const express = require('express');
const { body, validationResult } = require('express-validator');
const clienteService = require('../services/clienteService');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

const router = express.Router();

// Obter todos os clientes (Apenas Admin)
router.get('/', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const clientes = await clienteService.listarTodos();
    res.json(clientes);
  } catch (erro) {
    console.error('Erro ao buscar clientes:', erro);
    res.status(500).json({ erro: erro.message });
  }
});

// Obter cliente por ID (Admin ou próprio perfil)
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const clienteId = req.params.id;

    // Verificar permissão
    clienteService.verificarPermissao(req.user, clienteId);

    const cliente = await clienteService.buscarPorId(clienteId);
    res.json(cliente);
  } catch (erro) {
    console.error('Erro ao buscar cliente:', erro);
    const status = erro.message === 'Acesso negado' ? 403 : 
                   erro.message === 'Cliente não encontrado' ? 404 : 500;
    res.status(status).json({ erro: erro.message });
  }
});

// Obter histórico de locações do cliente
router.get('/:id/locacoes', authMiddleware, async (req, res) => {
  try {
    const clienteId = req.params.id;

    // Verificar permissão
    clienteService.verificarPermissao(req.user, clienteId);

    const locacoes = await clienteService.buscarHistoricoLocacoes(clienteId);
    res.json(locacoes);
  } catch (erro) {
    console.error('Erro ao buscar histórico de locações:', erro);
    const status = erro.message === 'Acesso negado' ? 403 : 
                   erro.message === 'Cliente não encontrado' ? 404 : 500;
    res.status(status).json({ erro: erro.message });
  }
});

// Obter perfil do usuário atual
router.get('/me/profile', authMiddleware, async (req, res) => {
  try {
    const cliente = await clienteService.buscarPorId(req.user.id);
    res.json(cliente);
  } catch (erro) {
    console.error('Erro ao buscar perfil:', erro);
    const status = erro.message === 'Cliente não encontrado' ? 404 : 500;
    res.status(status).json({ erro: erro.message });
  }
});

// Atualizar perfil do cliente
router.put('/:id', authMiddleware, [
  body('nome').optional().notEmpty().withMessage('Nome não pode estar vazio'),
  body('email').optional().isEmail().withMessage('Email válido é obrigatório'),
  body('telefone').optional().notEmpty().withMessage('Telefone não pode estar vazio'),
  body('endereco').optional().notEmpty().withMessage('Endereço não pode estar vazio'),
  body('senha').optional().isLength({ min: 6 }).withMessage('Senha deve ter no mínimo 6 caracteres')
], async (req, res) => {
  try {
    const erros = validationResult(req);
    if (!erros.isEmpty()) {
      return res.status(400).json({ erros: erros.array() });
    }

    const clienteId = req.params.id;

    // Verificar permissão
    clienteService.verificarPermissao(req.user, clienteId);

    const clienteAtualizado = await clienteService.atualizar(clienteId, req.body);

    res.json({
      mensagem: 'Perfil atualizado com sucesso',
      cliente: clienteAtualizado
    });
  } catch (erro) {
    console.error('Erro ao atualizar cliente:', erro);
    const status = erro.message === 'Acesso negado' ? 403 : 
                   erro.message === 'Cliente não encontrado' ? 404 :
                   erro.message.includes('Email') ? 400 : 500;
    res.status(status).json({ erro: erro.message });
  }
});

// Deletar cliente (Apenas Admin)
router.delete('/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const clienteId = req.params.id;

    await clienteService.deletar(clienteId);

    res.json({ mensagem: 'Cliente deletado com sucesso' });
  } catch (erro) {
    console.error('Erro ao deletar cliente:', erro);
    const status = erro.message === 'Cliente não encontrado' ? 404 :
                   erro.message.includes('locações ativas') ? 400 : 500;
    res.status(status).json({ erro: erro.message });
  }
});

module.exports = router;
