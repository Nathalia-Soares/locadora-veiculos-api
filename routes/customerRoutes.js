const express = require('express');
const { body, validationResult } = require('express-validator');
const bcrypt = require('bcryptjs');
const db = require('../config/database');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

const router = express.Router();

// Get all customers (Admin only)
router.get('/', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const [customers] = await db.execute(
      'SELECT id, name, email, phone, cpf, address, created_at FROM customers ORDER BY created_at DESC'
    );

    res.json(customers);
  } catch (error) {
    console.error('Error fetching customers:', error);
    res.status(500).json({ error: 'Server error fetching customers' });
  }
});

// Get customer by ID (Admin or own profile)
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const customerId = req.params.id;

    // Check if user is admin or accessing own profile
    if (req.user.role !== 'admin' && req.user.id !== parseInt(customerId)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const [customers] = await db.execute(
      'SELECT id, name, email, phone, cpf, address, created_at FROM customers WHERE id = ?',
      [customerId]
    );

    if (customers.length === 0) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    res.json(customers[0]);
  } catch (error) {
    console.error('Error fetching customer:', error);
    res.status(500).json({ error: 'Server error fetching customer' });
  }
});

// Get customer rental history
router.get('/:id/rentals', authMiddleware, async (req, res) => {
  try {
    const customerId = req.params.id;

    // Check if user is admin or accessing own rentals
    if (req.user.role !== 'admin' && req.user.id !== parseInt(customerId)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const [rentals] = await db.execute(`
      SELECT 
        r.*,
        v.brand,
        v.model,
        v.year,
        v.plate
      FROM rentals r
      JOIN vehicles v ON r.vehicle_id = v.id
      WHERE r.customer_id = ?
      ORDER BY r.created_at DESC
    `, [customerId]);

    res.json(rentals);
  } catch (error) {
    console.error('Error fetching rental history:', error);
    res.status(500).json({ error: 'Server error fetching rental history' });
  }
});

// Update customer profile
router.put('/:id', authMiddleware, [
  body('name').optional().notEmpty().withMessage('Name cannot be empty'),
  body('email').optional().isEmail().withMessage('Valid email is required'),
  body('phone').optional().notEmpty().withMessage('Phone cannot be empty'),
  body('address').optional().notEmpty().withMessage('Address cannot be empty'),
  body('password').optional().isLength({ min: 6 }).withMessage('Password must be at least 6 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const customerId = req.params.id;

    // Check if user is admin or updating own profile
    if (req.user.role !== 'admin' && req.user.id !== parseInt(customerId)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Check if customer exists
    const [existingCustomer] = await db.execute(
      'SELECT * FROM customers WHERE id = ?',
      [customerId]
    );

    if (existingCustomer.length === 0) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    // Check if new email conflicts with another customer
    if (req.body.email && req.body.email !== existingCustomer[0].email) {
      const [emailCheck] = await db.execute(
        'SELECT id FROM customers WHERE email = ? AND id != ?',
        [req.body.email, customerId]
      );

      if (emailCheck.length > 0) {
        return res.status(400).json({ error: 'Email already exists' });
      }
    }

    const updateFields = [];
    const updateValues = [];

    const allowedFields = ['name', 'email', 'phone', 'address'];

    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        updateFields.push(`${field} = ?`);
        updateValues.push(req.body[field]);
      }
    });

    // Handle password update separately (hash it)
    if (req.body.password) {
      const hashedPassword = await bcrypt.hash(req.body.password, 12);
      updateFields.push('password = ?');
      updateValues.push(hashedPassword);
    }

    if (updateFields.length === 0) {
      return res.status(400).json({ error: 'No valid fields to update' });
    }

    updateValues.push(customerId);

    await db.execute(
      `UPDATE customers SET ${updateFields.join(', ')} WHERE id = ?`,
      updateValues
    );

    // Fetch updated customer (without password)
    const [updatedCustomer] = await db.execute(
      'SELECT id, name, email, phone, cpf, address, created_at FROM customers WHERE id = ?',
      [customerId]
    );

    res.json({
      message: 'Profile updated successfully',
      customer: updatedCustomer[0]
    });
  } catch (error) {
    console.error('Error updating customer:', error);
    res.status(500).json({ error: 'Server error updating customer' });
  }
});

// Delete customer (Admin only)
router.delete('/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const customerId = req.params.id;

    // Check if customer exists
    const [existingCustomer] = await db.execute(
      'SELECT * FROM customers WHERE id = ?',
      [customerId]
    );

    if (existingCustomer.length === 0) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    // Check if customer has active rentals
    const [activeRentals] = await db.execute(
      'SELECT id FROM rentals WHERE customer_id = ? AND status IN ("active", "pending")',
      [customerId]
    );

    if (activeRentals.length > 0) {
      return res.status(400).json({ error: 'Cannot delete customer with active rentals' });
    }

    await db.execute('DELETE FROM customers WHERE id = ?', [customerId]);

    res.json({ message: 'Customer deleted successfully' });
  } catch (error) {
    console.error('Error deleting customer:', error);
    res.status(500).json({ error: 'Server error deleting customer' });
  }
});

// Get current user profile
router.get('/me/profile', authMiddleware, async (req, res) => {
  try {
    const [customers] = await db.execute(
      'SELECT id, name, email, phone, cpf, address, role, created_at FROM customers WHERE id = ?',
      [req.user.id]
    );

    if (customers.length === 0) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    res.json(customers[0]);
  } catch (error) {
    console.error('Error fetching profile:', error);
    res.status(500).json({ error: 'Server error fetching profile' });
  }
});

module.exports = router;