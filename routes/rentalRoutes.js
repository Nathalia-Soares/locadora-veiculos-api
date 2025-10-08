const express = require('express');
const { body, validationResult, query } = require('express-validator');
const db = require('../config/database');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

const router = express.Router();

// Get all rentals (Admin only)
router.get('/', authMiddleware, adminMiddleware, [
  query('status').optional().isIn(['pending', 'active', 'completed', 'cancelled']),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { status, page = 1, limit = 10 } = req.query;

    let query = `
      SELECT 
        r.*,
        c.name as customer_name,
        c.email as customer_email,
        v.brand,
        v.model,
        v.year,
        v.plate
      FROM rentals r
      JOIN customers c ON r.customer_id = c.id
      JOIN vehicles v ON r.vehicle_id = v.id
      WHERE 1=1
    `;
    const params = [];

    if (status) {
      query += ' AND r.status = ?';
      params.push(status);
    }

    // Add pagination
    const offset = (page - 1) * limit;
    query += ' ORDER BY r.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), offset);

    const [rentals] = await db.execute(query, params);

    // Get total count
    let countQuery = 'SELECT COUNT(*) as total FROM rentals WHERE 1=1';
    const countParams = [];

    if (status) {
      countQuery += ' AND status = ?';
      countParams.push(status);
    }

    const [countResult] = await db.execute(countQuery, countParams);
    const total = countResult[0].total;

    res.json({
      rentals,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching rentals:', error);
    res.status(500).json({ error: 'Server error fetching rentals' });
  }
});

// Get rental by ID
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const rentalId = req.params.id;

    const [rentals] = await db.execute(`
      SELECT 
        r.*,
        c.name as customer_name,
        c.email as customer_email,
        c.phone as customer_phone,
        v.brand,
        v.model,
        v.year,
        v.plate,
        v.color,
        v.fuel_type,
        v.transmission
      FROM rentals r
      JOIN customers c ON r.customer_id = c.id
      JOIN vehicles v ON r.vehicle_id = v.id
      WHERE r.id = ?
    `, [rentalId]);

    if (rentals.length === 0) {
      return res.status(404).json({ error: 'Rental not found' });
    }

    const rental = rentals[0];

    // Check if user is admin or owns this rental
    if (req.user.role !== 'admin' && req.user.id !== rental.customer_id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    res.json(rental);
  } catch (error) {
    console.error('Error fetching rental:', error);
    res.status(500).json({ error: 'Server error fetching rental' });
  }
});

// Create new rental
router.post('/', authMiddleware, [
  body('vehicle_id').isInt({ min: 1 }).withMessage('Valid vehicle ID is required'),
  body('start_date').isISO8601().withMessage('Valid start date is required'),
  body('end_date').isISO8601().withMessage('Valid end date is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { vehicle_id, start_date, end_date } = req.body;
    const customer_id = req.user.id;

    // Validate dates
    const startDate = new Date(start_date);
    const endDate = new Date(end_date);
    const now = new Date();

    if (startDate < now) {
      return res.status(400).json({ error: 'Start date cannot be in the past' });
    }

    if (endDate <= startDate) {
      return res.status(400).json({ error: 'End date must be after start date' });
    }

    // Check if vehicle exists and is available
    const [vehicles] = await db.execute(
      'SELECT * FROM vehicles WHERE id = ? AND available = 1',
      [vehicle_id]
    );

    if (vehicles.length === 0) {
      return res.status(400).json({ error: 'Vehicle not found or not available' });
    }

    const vehicle = vehicles[0];

    // Check for conflicting rentals
    const [conflictingRentals] = await db.execute(`
      SELECT id FROM rentals 
      WHERE vehicle_id = ? 
      AND status IN ('pending', 'active')
      AND (
        (start_date <= ? AND end_date > ?) OR
        (start_date < ? AND end_date >= ?) OR
        (start_date >= ? AND end_date <= ?)
      )
    `, [vehicle_id, start_date, start_date, end_date, end_date, start_date, end_date]);

    if (conflictingRentals.length > 0) {
      return res.status(400).json({ error: 'Vehicle is not available for the selected dates' });
    }

    // Calculate total amount
    const days = Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24));
    const total_amount = days * vehicle.daily_rate;

    const [result] = await db.execute(`
      INSERT INTO rentals (customer_id, vehicle_id, start_date, end_date, total_amount, status)
      VALUES (?, ?, ?, ?, ?, 'pending')
    `, [customer_id, vehicle_id, start_date, end_date, total_amount]);

    // Get the created rental with joined data
    const [createdRental] = await db.execute(`
      SELECT 
        r.*,
        c.name as customer_name,
        c.email as customer_email,
        v.brand,
        v.model,
        v.year,
        v.plate
      FROM rentals r
      JOIN customers c ON r.customer_id = c.id
      JOIN vehicles v ON r.vehicle_id = v.id
      WHERE r.id = ?
    `, [result.insertId]);

    res.status(201).json({
      message: 'Rental created successfully',
      rental: createdRental[0]
    });
  } catch (error) {
    console.error('Error creating rental:', error);
    res.status(500).json({ error: 'Server error creating rental' });
  }
});

// Update rental status (Admin only)
router.put('/:id/status', authMiddleware, adminMiddleware, [
  body('status').isIn(['pending', 'active', 'completed', 'cancelled']).withMessage('Valid status is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const rentalId = req.params.id;
    const { status } = req.body;

    // Check if rental exists
    const [existingRental] = await db.execute(
      'SELECT * FROM rentals WHERE id = ?',
      [rentalId]
    );

    if (existingRental.length === 0) {
      return res.status(404).json({ error: 'Rental not found' });
    }

    const rental = existingRental[0];

    // Validate status transitions
    const validTransitions = {
      'pending': ['active', 'cancelled'],
      'active': ['completed', 'cancelled'],
      'completed': [],
      'cancelled': []
    };

    if (!validTransitions[rental.status].includes(status)) {
      return res.status(400).json({ 
        error: `Cannot change status from ${rental.status} to ${status}` 
      });
    }

    await db.execute(
      'UPDATE rentals SET status = ? WHERE id = ?',
      [status, rentalId]
    );

    // Get updated rental
    const [updatedRental] = await db.execute(`
      SELECT 
        r.*,
        c.name as customer_name,
        c.email as customer_email,
        v.brand,
        v.model,
        v.year,
        v.plate
      FROM rentals r
      JOIN customers c ON r.customer_id = c.id
      JOIN vehicles v ON r.vehicle_id = v.id
      WHERE r.id = ?
    `, [rentalId]);

    res.json({
      message: 'Rental status updated successfully',
      rental: updatedRental[0]
    });
  } catch (error) {
    console.error('Error updating rental status:', error);
    res.status(500).json({ error: 'Server error updating rental status' });
  }
});

// Cancel rental (Customer or Admin)
router.put('/:id/cancel', authMiddleware, async (req, res) => {
  try {
    const rentalId = req.params.id;

    // Check if rental exists
    const [existingRental] = await db.execute(
      'SELECT * FROM rentals WHERE id = ?',
      [rentalId]
    );

    if (existingRental.length === 0) {
      return res.status(404).json({ error: 'Rental not found' });
    }

    const rental = existingRental[0];

    // Check if user is admin or owns this rental
    if (req.user.role !== 'admin' && req.user.id !== rental.customer_id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Check if rental can be cancelled
    if (rental.status === 'completed' || rental.status === 'cancelled') {
      return res.status(400).json({ error: 'Cannot cancel this rental' });
    }

    // Check if rental is too close to start date (24 hours rule)
    const startDate = new Date(rental.start_date);
    const now = new Date();
    const hoursUntilStart = (startDate - now) / (1000 * 60 * 60);

    if (hoursUntilStart < 24 && req.user.role !== 'admin') {
      return res.status(400).json({ 
        error: 'Cannot cancel rental less than 24 hours before start date' 
      });
    }

    await db.execute(
      'UPDATE rentals SET status = "cancelled" WHERE id = ?',
      [rentalId]
    );

    // Get updated rental
    const [updatedRental] = await db.execute(`
      SELECT 
        r.*,
        c.name as customer_name,
        c.email as customer_email,
        v.brand,
        v.model,
        v.year,
        v.plate
      FROM rentals r
      JOIN customers c ON r.customer_id = c.id
      JOIN vehicles v ON r.vehicle_id = v.id
      WHERE r.id = ?
    `, [rentalId]);

    res.json({
      message: 'Rental cancelled successfully',
      rental: updatedRental[0]
    });
  } catch (error) {
    console.error('Error cancelling rental:', error);
    res.status(500).json({ error: 'Server error cancelling rental' });
  }
});

// Get available vehicles for specific dates
router.get('/available-vehicles', [
  query('start_date').isISO8601().withMessage('Valid start date is required'),
  query('end_date').isISO8601().withMessage('Valid end date is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { start_date, end_date } = req.query;

    // Validate dates
    const startDate = new Date(start_date);
    const endDate = new Date(end_date);
    const now = new Date();

    if (startDate < now) {
      return res.status(400).json({ error: 'Start date cannot be in the past' });
    }

    if (endDate <= startDate) {
      return res.status(400).json({ error: 'End date must be after start date' });
    }

    const [vehicles] = await db.execute(`
      SELECT v.* FROM vehicles v
      WHERE v.available = 1
      AND v.id NOT IN (
        SELECT r.vehicle_id FROM rentals r
        WHERE r.status IN ('pending', 'active')
        AND (
          (r.start_date <= ? AND r.end_date > ?) OR
          (r.start_date < ? AND r.end_date >= ?) OR
          (r.start_date >= ? AND r.end_date <= ?)
        )
      )
      ORDER BY v.daily_rate ASC
    `, [start_date, start_date, end_date, end_date, start_date, end_date]);

    // Calculate rental cost for each vehicle
    const days = Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24));
    const vehiclesWithCost = vehicles.map(vehicle => ({
      ...vehicle,
      rental_days: days,
      total_cost: days * vehicle.daily_rate
    }));

    res.json({
      vehicles: vehiclesWithCost,
      rental_period: {
        start_date,
        end_date,
        days
      }
    });
  } catch (error) {
    console.error('Error fetching available vehicles:', error);
    res.status(500).json({ error: 'Server error fetching available vehicles' });
  }
});

module.exports = router;