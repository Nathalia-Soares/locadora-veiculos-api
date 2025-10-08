const express = require('express');
const { body, validationResult, query } = require('express-validator');
const db = require('../config/database');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

const router = express.Router();

// Simple test route to check basic database connectivity
router.get('/test', async (req, res) => {
  try {
    console.log('Testing basic database connection...');
    const [vehicles] = await db.execute('SELECT * FROM vehicles LIMIT 5');
    res.json({ 
      success: true, 
      count: vehicles.length,
      vehicles: vehicles 
    });
  } catch (error) {
    console.error('Test route error:', error);
    res.status(500).json({ error: 'Database connection error', details: error.message });
  }
});

// Test with hardcoded values (no parameters)
router.get('/test-hardcoded', async (req, res) => {
  try {
    console.log('Testing with hardcoded LIMIT/OFFSET...');
    const [vehicles] = await db.execute('SELECT * FROM vehicles ORDER BY created_at DESC LIMIT 10 OFFSET 0');
    const [countResult] = await db.execute('SELECT COUNT(*) as total FROM vehicles');
    res.json({ 
      success: true, 
      vehicles,
      total: countResult[0].total
    });
  } catch (error) {
    console.error('Hardcoded test error:', error);
    res.status(500).json({ error: 'Database error', details: error.message });
  }
});

// Test with single parameter
router.get('/test-single-param', async (req, res) => {
  try {
    console.log('Testing with single parameter...');
    const [vehicles] = await db.execute('SELECT * FROM vehicles LIMIT ?', [5]);
    res.json({ 
      success: true, 
      count: vehicles.length,
      vehicles
    });
  } catch (error) {
    console.error('Single param test error:', error);
    res.status(500).json({ error: 'Single param error', details: error.message });
  }
});

// Test with two parameters separately
router.get('/test-two-params', async (req, res) => {
  try {
    console.log('Testing with two parameters...');
    const limit = 10;
    const offset = 0;
    console.log('Limit:', limit, 'Offset:', offset);
    console.log('Types - Limit:', typeof limit, 'Offset:', typeof offset);
    
    const [vehicles] = await db.execute('SELECT * FROM vehicles ORDER BY created_at DESC LIMIT ? OFFSET ?', [limit, offset]);
    res.json({ 
      success: true, 
      count: vehicles.length,
      vehicles
    });
  } catch (error) {
    console.error('Two params test error:', error);
    res.status(500).json({ error: 'Two params error', details: error.message, sql: error.sql });
  }
});

// Simple route without complex filters
router.get('/simple', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    
    console.log('Simple route - page:', page, 'limit:', limit, 'offset:', offset);
    
    const [vehicles] = await db.execute(
      'SELECT * FROM vehicles ORDER BY created_at DESC LIMIT ? OFFSET ?',
      [limit, offset]
    );
    
    const [countResult] = await db.execute('SELECT COUNT(*) as total FROM vehicles');
    const total = countResult[0].total;
    
    res.json({
      vehicles,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Simple route error:', error);
    res.status(500).json({ error: 'Server error', details: error.message });
  }
});

// Get all vehicles with optional filters
router.get('/', async (req, res) => {
  try {
    console.log('Raw query params:', req.query);
    // LOG DETALHADO DOS PARÂMETROS
    function logParams(sql, params) {
      console.log('--- SQL DEBUG ---');
      console.log('SQL:', sql);
      console.log('Params:', params);
      params.forEach((p, i) => {
        console.log(`Param[${i}]:`, p, '| Tipo:', typeof p);
      });
      console.log('Qtd de placeholders (?):', (sql.match(/\?/g) || []).length);
      console.log('Qtd de params:', params.length);
      console.log('------------------');
    }
    
    const {
      brand,
      model,
      year,
      minPrice,
      maxPrice,
      available,
      page = 1,
      limit = 10
    } = req.query;

    // Build query step by step
    let query = 'SELECT * FROM vehicles WHERE 1=1';
    const params = [];

    // Apply filters with careful validation
    if (brand && typeof brand === 'string' && brand.trim() !== '') {
      query += ' AND brand LIKE ?';
      params.push(`%${brand.trim()}%`);
      console.log('Added brand filter:', brand);
    }

    if (model && typeof model === 'string' && model.trim() !== '') {
      query += ' AND model LIKE ?';
      params.push(`%${model.trim()}%`);
      console.log('Added model filter:', model);
    }

    if (year) {
      const yearNum = parseInt(year);
      if (!isNaN(yearNum) && yearNum > 1900 && yearNum <= new Date().getFullYear() + 1) {
        query += ' AND year = ?';
        params.push(yearNum);
        console.log('Added year filter:', yearNum);
      }
    }

    if (minPrice) {
      const minPriceNum = parseFloat(minPrice);
      if (!isNaN(minPriceNum) && minPriceNum >= 0) {
        query += ' AND daily_rate >= ?';
        params.push(minPriceNum);
        console.log('Added minPrice filter:', minPriceNum);
      }
    }

    if (maxPrice) {
      const maxPriceNum = parseFloat(maxPrice);
      if (!isNaN(maxPriceNum) && maxPriceNum >= 0) {
        query += ' AND daily_rate <= ?';
        params.push(maxPriceNum);
        console.log('Added maxPrice filter:', maxPriceNum);
      }
    }

    // Handle available filter
    if (available !== undefined && available !== null && available !== '') {
      console.log('Available param received:', available, 'Type:', typeof available);
      
      let shouldAddFilter = false;
      let availableValue;
      
      const availableStr = String(available).toLowerCase().trim();
      if (availableStr === 'true' || availableStr === '1') {
        availableValue = 1; // Use integer for MySQL BOOLEAN field
        shouldAddFilter = true;
      } else if (availableStr === 'false' || availableStr === '0') {
        availableValue = 0; // Use integer for MySQL BOOLEAN field
        shouldAddFilter = true;
      }
      
      if (shouldAddFilter) {
        query += ' AND available = ?';
        params.push(availableValue);
        console.log('Added available filter:', availableValue);
      } else {
        console.log('Skipped invalid available value:', available);
      }
    }

    // Handle pagination carefully - try string interpolation approach
    const pageNum = Math.max(1, parseInt(page) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit) || 10));
    const offsetNum = (pageNum - 1) * limitNum;
    
    // Use string interpolation instead of prepared statement for LIMIT/OFFSET
    // This is safe because we validate the numeric values
    query += ` ORDER BY created_at DESC LIMIT ${limitNum} OFFSET ${offsetNum}`;
    // Don't push to params array since we're using direct interpolation

    logParams(query, params);
    // Verifica se a quantidade de parâmetros bate com os placeholders
    const placeholderCount = (query.match(/\?/g) || []).length;
    if (params.length !== placeholderCount) {
      console.error('ERRO: quantidade de parâmetros não bate com placeholders!');
      return res.status(500).json({
        error: 'Parameter count mismatch',
        details: `${params.length} params vs ${placeholderCount} placeholders`,
        query,
        params
      });
    }
    const [vehicles] = await db.execute(query, params);

    // Build count query with same filters
    let countQuery = 'SELECT COUNT(*) as total FROM vehicles WHERE 1=1';
    const countParams = [];

    if (brand && typeof brand === 'string' && brand.trim() !== '') {
      countQuery += ' AND brand LIKE ?';
      countParams.push(`%${brand.trim()}%`);
    }

    if (model && typeof model === 'string' && model.trim() !== '') {
      countQuery += ' AND model LIKE ?';
      countParams.push(`%${model.trim()}%`);
    }

    if (year) {
      const yearNum = parseInt(year);
      if (!isNaN(yearNum) && yearNum > 1900 && yearNum <= new Date().getFullYear() + 1) {
        countQuery += ' AND year = ?';
        countParams.push(yearNum);
      }
    }

    if (minPrice) {
      const minPriceNum = parseFloat(minPrice);
      if (!isNaN(minPriceNum) && minPriceNum >= 0) {
        countQuery += ' AND daily_rate >= ?';
        countParams.push(minPriceNum);
      }
    }

    if (maxPrice) {
      const maxPriceNum = parseFloat(maxPrice);
      if (!isNaN(maxPriceNum) && maxPriceNum >= 0) {
        countQuery += ' AND daily_rate <= ?';
        countParams.push(maxPriceNum);
      }
    }

    if (available !== undefined && available !== null && available !== '') {
      const availableStr = String(available).toLowerCase().trim();
      let shouldAddFilter = false;
      let availableValue;
      
      if (availableStr === 'true' || availableStr === '1') {
        availableValue = 1;
        shouldAddFilter = true;
      } else if (availableStr === 'false' || availableStr === '0') {
        availableValue = 0;
        shouldAddFilter = true;
      }
      
      if (shouldAddFilter) {
        countQuery += ' AND available = ?';
        countParams.push(availableValue);
      }
    }

  logParams(countQuery, countParams);

    const [countResult] = await db.execute(countQuery, countParams);
    const total = countResult[0].total;

    res.json({
      vehicles,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        pages: Math.ceil(total / limitNum)
      }
    });
  } catch (error) {
    console.error('Error fetching vehicles:', error);
    res.status(500).json({ 
      error: 'Server error fetching vehicles',
      details: error.message,
      query: error.sql || 'N/A'
    });
  }
});

// Get vehicle by ID
router.get('/:id', async (req, res) => {
  try {
    const [vehicles] = await db.execute(
      'SELECT * FROM vehicles WHERE id = ?',
      [req.params.id]
    );

    if (vehicles.length === 0) {
      return res.status(404).json({ error: 'Vehicle not found' });
    }

    res.json(vehicles[0]);
  } catch (error) {
    console.error('Error fetching vehicle:', error);
    res.status(500).json({ error: 'Server error fetching vehicle' });
  }
});

// Create new vehicle (Admin only)
router.post('/', authMiddleware, adminMiddleware, [
  body('brand').notEmpty().withMessage('Brand is required'),
  body('model').notEmpty().withMessage('Model is required'),
  body('year').isInt({ min: 1900, max: new Date().getFullYear() + 1 }).withMessage('Valid year is required'),
  body('plate').notEmpty().withMessage('Plate is required'),
  body('color').notEmpty().withMessage('Color is required'),
  body('fuel_type').notEmpty().withMessage('Fuel type is required'),
  body('transmission').notEmpty().withMessage('Transmission is required'),
  body('daily_rate').isFloat({ min: 0 }).withMessage('Valid daily rate is required'),
  body('description').optional().isString()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      brand,
      model,
      year,
      plate,
      color,
      fuel_type,
      transmission,
      daily_rate,
      description
    } = req.body;

    // Check if plate already exists
    const [existingVehicle] = await db.execute(
      'SELECT id FROM vehicles WHERE plate = ?',
      [plate]
    );

    if (existingVehicle.length > 0) {
      return res.status(400).json({ error: 'Vehicle with this plate already exists' });
    }

    const [result] = await db.execute(
      `INSERT INTO vehicles (brand, model, year, plate, color, fuel_type, transmission, daily_rate, description, available) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [brand, model, year, plate, color, fuel_type, transmission, daily_rate, description || '', 1]
    );

    res.status(201).json({
      message: 'Vehicle created successfully',
      vehicle: {
        id: result.insertId,
        brand,
        model,
        year,
        plate,
        color,
        fuel_type,
        transmission,
        daily_rate,
        description,
        available: true
      }
    });
  } catch (error) {
    console.error('Error creating vehicle:', error);
    res.status(500).json({ error: 'Server error creating vehicle' });
  }
});

// Update vehicle (Admin only)
router.put('/:id', authMiddleware, adminMiddleware, [
  body('brand').optional().notEmpty().withMessage('Brand cannot be empty'),
  body('model').optional().notEmpty().withMessage('Model cannot be empty'),
  body('year').optional().isInt({ min: 1900, max: new Date().getFullYear() + 1 }).withMessage('Valid year is required'),
  body('plate').optional().notEmpty().withMessage('Plate cannot be empty'),
  body('color').optional().notEmpty().withMessage('Color cannot be empty'),
  body('fuel_type').optional().notEmpty().withMessage('Fuel type cannot be empty'),
  body('transmission').optional().notEmpty().withMessage('Transmission cannot be empty'),
  body('daily_rate').optional().isFloat({ min: 0 }).withMessage('Valid daily rate is required'),
  body('available').optional().isBoolean().withMessage('Available must be boolean'),
  body('description').optional().isString()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const vehicleId = req.params.id;

    // Check if vehicle exists
    const [existingVehicle] = await db.execute(
      'SELECT * FROM vehicles WHERE id = ?',
      [vehicleId]
    );

    if (existingVehicle.length === 0) {
      return res.status(404).json({ error: 'Vehicle not found' });
    }

    // Check if new plate conflicts with another vehicle
    if (req.body.plate && req.body.plate !== existingVehicle[0].plate) {
      const [plateCheck] = await db.execute(
        'SELECT id FROM vehicles WHERE plate = ? AND id != ?',
        [req.body.plate, vehicleId]
      );

      if (plateCheck.length > 0) {
        return res.status(400).json({ error: 'Vehicle with this plate already exists' });
      }
    }

    const updateFields = [];
    const updateValues = [];

    const allowedFields = ['brand', 'model', 'year', 'plate', 'color', 'fuel_type', 'transmission', 'daily_rate', 'description', 'available'];

    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        updateFields.push(`${field} = ?`);
        updateValues.push(req.body[field]);
      }
    });

    if (updateFields.length === 0) {
      return res.status(400).json({ error: 'No valid fields to update' });
    }

    updateValues.push(vehicleId);

    await db.execute(
      `UPDATE vehicles SET ${updateFields.join(', ')} WHERE id = ?`,
      updateValues
    );

    // Fetch updated vehicle
    const [updatedVehicle] = await db.execute(
      'SELECT * FROM vehicles WHERE id = ?',
      [vehicleId]
    );

    res.json({
      message: 'Vehicle updated successfully',
      vehicle: updatedVehicle[0]
    });
  } catch (error) {
    console.error('Error updating vehicle:', error);
    res.status(500).json({ error: 'Server error updating vehicle' });
  }
});

// Delete vehicle (Admin only)
router.delete('/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const vehicleId = req.params.id;

    // Check if vehicle exists
    const [existingVehicle] = await db.execute(
      'SELECT * FROM vehicles WHERE id = ?',
      [vehicleId]
    );

    if (existingVehicle.length === 0) {
      return res.status(404).json({ error: 'Vehicle not found' });
    }

    // Check if vehicle has active rentals
    const [activeRentals] = await db.execute(
      'SELECT id FROM rentals WHERE vehicle_id = ? AND status IN ("active", "pending")',
      [vehicleId]
    );

    if (activeRentals.length > 0) {
      return res.status(400).json({ error: 'Cannot delete vehicle with active rentals' });
    }

    await db.execute('DELETE FROM vehicles WHERE id = ?', [vehicleId]);

    res.json({ message: 'Vehicle deleted successfully' });
  } catch (error) {
    console.error('Error deleting vehicle:', error);
    res.status(500).json({ error: 'Server error deleting vehicle' });
  }
});

module.exports = router;