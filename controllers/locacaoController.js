const express = require('express');
const { body, validationResult, query } = require('express-validator');
const locacaoService = require('../services/locacaoService');
const veiculoService = require('../services/veiculoService');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

const router = express.Router();

// Obter todas as locações (Apenas Admin)
router.get('/', authMiddleware, adminMiddleware, [
  query('status').optional().isIn(['pendente', 'ativa', 'concluida', 'cancelada']),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 })
], async (req, res) => {
  try {
    const erros = validationResult(req);
    if (!erros.isEmpty()) {
      return res.status(400).json({ erros: erros.array() });
    }

    const { status, page, limit } = req.query;
    const resultado = await locacaoService.listar({ status }, page, limit);

    res.json(resultado);
  } catch (erro) {
    console.error('Erro ao buscar locações:', erro);
    res.status(500).json({ erro: erro.message });
  }
});

// Obter locação por ID
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const locacaoId = req.params.id;
    const locacao = await locacaoService.buscarPorId(locacaoId);

    // Verificar permissão
    locacaoService.verificarPermissao(req.user, locacao);

    res.json(locacao);
  } catch (erro) {
    console.error('Erro ao buscar locação:', erro);
    const status = erro.message === 'Acesso negado' ? 403 : 
                   erro.message === 'Locação não encontrada' ? 404 : 500;
    res.status(status).json({ erro: erro.message });
  }
});

// Obter veículos disponíveis para datas específicas
router.get('/available-vehicles', [
  query('data_inicio').isISO8601().withMessage('Data de início válida é obrigatória'),
  query('data_fim').isISO8601().withMessage('Data de fim válida é obrigatória')
], async (req, res) => {
  try {
    const erros = validationResult(req);
    if (!erros.isEmpty()) {
      return res.status(400).json({ erros: erros.array() });
    }

    const { data_inicio, data_fim } = req.query;
    const resultado = await veiculoService.buscarDisponiveisPorPeriodo(data_inicio, data_fim);

    res.json(resultado);
  } catch (erro) {
    console.error('Erro ao buscar veículos disponíveis:', erro);
    const status = erro.message.includes('Data') ? 400 : 500;
    res.status(status).json({ erro: erro.message });
  }
});

// Criar nova locação
router.post('/', authMiddleware, [
  body('veiculo_id').isInt({ min: 1 }).withMessage('ID de veículo válido é obrigatório'),
  body('data_inicio').isISO8601().withMessage('Data de início válida é obrigatória'),
  body('data_fim').isISO8601().withMessage('Data de fim válida é obrigatória')
], async (req, res) => {
  try {
    const erros = validationResult(req);
    if (!erros.isEmpty()) {
      return res.status(400).json({ erros: erros.array() });
    }

    const locacao = await locacaoService.criar(req.body, req.user.id);

    res.status(201).json({
      mensagem: 'Locação criada com sucesso',
      locacao
    });
  } catch (erro) {
    console.error('Erro ao criar locação:', erro);
    const status = erro.message.includes('Data') || 
                   erro.message.includes('Veículo') ||
                   erro.message.includes('disponível') ? 400 : 500;
    res.status(status).json({ erro: erro.message });
  }
});

// Atualizar status da locação (Apenas Admin)
router.put('/:id/status', authMiddleware, adminMiddleware, [
  body('status').isIn(['pendente', 'ativa', 'concluida', 'cancelada']).withMessage('Status válido é obrigatório')
], async (req, res) => {
  try {
    const erros = validationResult(req);
    if (!erros.isEmpty()) {
      return res.status(400).json({ erros: erros.array() });
    }

    const locacaoId = req.params.id;
    const { status } = req.body;

    const locacaoAtualizada = await locacaoService.atualizarStatus(locacaoId, status);

    res.json({
      mensagem: 'Status da locação atualizado com sucesso',
      locacao: locacaoAtualizada
    });
  } catch (erro) {
    console.error('Erro ao atualizar status da locação:', erro);
    const statusCode = erro.message === 'Locação não encontrada' ? 404 :
                       erro.message.includes('status') ? 400 : 500;
    res.status(statusCode).json({ erro: erro.message });
  }
});

// Cancelar locação (Cliente ou Admin)
router.put('/:id/cancel', authMiddleware, async (req, res) => {
  try {
    const locacaoId = req.params.id;
    const locacaoAtualizada = await locacaoService.cancelar(locacaoId, req.user);

    res.json({
      mensagem: 'Locação cancelada com sucesso',
      locacao: locacaoAtualizada
    });
  } catch (erro) {
    console.error('Erro ao cancelar locação:', erro);
    const status = erro.message === 'Acesso negado' ? 403 :
                   erro.message === 'Locação não encontrada' ? 404 :
                   erro.message.includes('cancelar') || erro.message.includes('24 horas') ? 400 : 500;
    res.status(status).json({ erro: erro.message });
  }
});

module.exports = router;
