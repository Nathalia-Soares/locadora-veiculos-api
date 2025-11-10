const express = require('express');
const { body, validationResult } = require('express-validator');
const authService = require('../services/authService');

const router = express.Router();

// Registrar cliente
router.post('/register', [
  body('nome').notEmpty().withMessage('Nome é obrigatório'),
  body('email').isEmail().withMessage('Email válido é obrigatório'),
  body('senha').isLength({ min: 6 }).withMessage('Senha deve ter no mínimo 6 caracteres'),
  body('telefone').notEmpty().withMessage('Telefone é obrigatório'),
  body('cpf').notEmpty().withMessage('CPF é obrigatório'),
  body('endereco').notEmpty().withMessage('Endereço é obrigatório')
], async (req, res) => {
  try {
    console.log('Tentativa de registro:', req.body);
    
    const erros = validationResult(req);
    if (!erros.isEmpty()) {
      console.log('Erros de validação:', erros.array());
      return res.status(400).json({ erros: erros.array() });
    }

    const resultado = await authService.registrar(req.body);

    res.status(201).json({
      mensagem: 'Cliente registrado com sucesso',
      ...resultado
    });
  } catch (erro) {
    console.error('Erro no registro:', erro);
    res.status(400).json({ erro: erro.message });
  }
});

// Login
router.post('/login', [
  body('email').isEmail().withMessage('Email válido é obrigatório'),
  body('senha').notEmpty().withMessage('Senha é obrigatória')
], async (req, res) => {
  try {
    console.log('Tentativa de login para email:', req.body.email);
    
    const erros = validationResult(req);
    if (!erros.isEmpty()) {
      console.log('Erros de validação no login:', erros.array());
      return res.status(400).json({ erros: erros.array() });
    }

    const { email, senha } = req.body;
    const resultado = await authService.login(email, senha);

    res.json({
      mensagem: 'Login realizado com sucesso',
      ...resultado
    });
  } catch (erro) {
    console.error('Erro no login:', erro);
    res.status(400).json({ erro: erro.message });
  }
});

module.exports = router;
