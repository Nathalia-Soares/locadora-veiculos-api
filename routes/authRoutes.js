const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const db = require('../config/database');

const router = express.Router();

// Register customer
router.post('/register', [
  body('name').notEmpty().withMessage('Name is required'),
  body('email').isEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('phone').notEmpty().withMessage('Phone is required'),
  body('cpf').notEmpty().withMessage('CPF is required'),
  body('address').notEmpty().withMessage('Address is required')
], async (req, res) => {
  try {
    console.log('Registration attempt:', req.body);
    
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      console.log('Validation errors:', errors.array());
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, email, password, phone, cpf, address } = req.body;

    console.log('Checking for existing user...');
    // Check if user already exists
    const [existingUser] = await db.execute(
      'SELECT id FROM customers WHERE email = ? OR cpf = ?',
      [email, cpf]
    );

    if (existingUser.length > 0) {
      console.log('User already exists');
      return res.status(400).json({ error: 'User already exists with this email or CPF' });
    }

    console.log('Hashing password...');
    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    console.log('Inserting new customer...');
    // Insert new customer - using string interpolation approach
    const insertQuery = `INSERT INTO customers (name, email, password, phone, cpf, address, role) VALUES (?, ?, ?, ?, ?, ?, ?)`;
    console.log('Insert query:', insertQuery);
    console.log('Insert params:', [name, email, '[HIDDEN]', phone, cpf, address, 'customer']);
    
    const [result] = await db.execute(
      insertQuery,
      [name, email, hashedPassword, phone, cpf, address, 'customer']
    );

    console.log('User created with ID:', result.insertId);

    // Generate JWT token
    const token = jwt.sign(
      { id: result.insertId, email, role: 'customer' },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    );

    res.status(201).json({
      message: 'Customer registered successfully',
      token,
      user: {
        id: result.insertId,
        name,
        email,
        role: 'customer'
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Server error during registration' });
  }
});

// Login
router.post('/login', [
  body('email').isEmail().withMessage('Valid email is required'),
  body('password').notEmpty().withMessage('Password is required')
], async (req, res) => {
  try {
    console.log('Login attempt for email:', req.body.email);
    
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      console.log('Login validation errors:', errors.array());
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password } = req.body;

    console.log('Searching for user...');
    // Check if user exists
    const [users] = await db.execute(
      'SELECT id, name, email, password, role FROM customers WHERE email = ?',
      [email]
    );

    console.log('Users found:', users.length);
    if (users.length === 0) {
      console.log('No user found with email:', email);
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    const user = users[0];
    console.log('User found:', { id: user.id, name: user.name, email: user.email, role: user.role });

    // Check password
    console.log('Comparing passwords...');
    const isPasswordValid = await bcrypt.compare(password, user.password);
    console.log('Password valid:', isPasswordValid);
    
    if (!isPasswordValid) {
      console.log('Invalid password for user:', email);
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    // Generate JWT token
    console.log('Generating JWT token...');
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    );

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Server error during login' });
  }
});

module.exports = router;