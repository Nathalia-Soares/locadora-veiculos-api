const express = require('express');
const { body, validationResult, query } = require('express-validator');
const veiculoService = require('../services/veiculoService');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

const router = express.Router();

// Obter todos os veículos com filtros opcionais
router.get('/', async (req, res) => {
  try {
    console.log('Parâmetros de query:', req.query);
    
    const { marca, modelo, ano, precoMin, precoMax, disponivel, page, limit } = req.query;
    
    const filtros = { marca, modelo, ano, precoMin, precoMax, disponivel };
    const resultado = await veiculoService.listar(filtros, page, limit);

    res.json(resultado);
  } catch (erro) {
    console.error('Erro ao buscar veículos:', erro);
    res.status(500).json({ erro: erro.message });
  }
});

// Obter veículo por ID
router.get('/:id', async (req, res) => {
  try {
    const veiculo = await veiculoService.buscarPorId(req.params.id);
    res.json(veiculo);
  } catch (erro) {
    console.error('Erro ao buscar veículo:', erro);
    const status = erro.message === 'Veículo não encontrado' ? 404 : 500;
    res.status(status).json({ erro: erro.message });
  }
});

// Criar novo veículo (Apenas Admin)
router.post('/', authMiddleware, adminMiddleware, [
  body('marca').notEmpty().withMessage('Marca é obrigatória'),
  body('modelo').notEmpty().withMessage('Modelo é obrigatório'),
  body('ano').isInt({ min: 1900, max: new Date().getFullYear() + 1 }).withMessage('Ano válido é obrigatório'),
  body('placa').notEmpty().withMessage('Placa é obrigatória'),
  body('cor').notEmpty().withMessage('Cor é obrigatória'),
  body('tipo_combustivel').notEmpty().withMessage('Tipo de combustível é obrigatório'),
  body('transmissao').notEmpty().withMessage('Transmissão é obrigatória'),
  body('avaliacao').isFloat({ min: 0 }).withMessage('Avaliação válida é obrigatória'),
  body('descricao').optional().isString()
], async (req, res) => {
  try {
    const erros = validationResult(req);
    if (!erros.isEmpty()) {
      return res.status(400).json({ erros: erros.array() });
    }

    const veiculo = await veiculoService.criar(req.body);

    res.status(201).json({
      mensagem: 'Veículo criado com sucesso',
      veiculo
    });
  } catch (erro) {
    console.error('Erro ao criar veículo:', erro);
    const status = erro.message.includes('placa') ? 400 :
                   erro.message.includes('Ano') ? 400 : 500;
    res.status(status).json({ erro: erro.message });
  }
});

// Atualizar veículo (Apenas Admin)
router.put('/:id', authMiddleware, adminMiddleware, [
  body('marca').optional().notEmpty().withMessage('Marca não pode estar vazia'),
  body('modelo').optional().notEmpty().withMessage('Modelo não pode estar vazio'),
  body('ano').optional().isInt({ min: 1900, max: new Date().getFullYear() + 1 }).withMessage('Ano válido é obrigatório'),
  body('placa').optional().notEmpty().withMessage('Placa não pode estar vazia'),
  body('cor').optional().notEmpty().withMessage('Cor não pode estar vazia'),
  body('tipo_combustivel').optional().notEmpty().withMessage('Tipo de combustível não pode estar vazio'),
  body('transmissao').optional().notEmpty().withMessage('Transmissão não pode estar vazia'),
  body('avaliacao').optional().isFloat({ min: 0 }).withMessage('Avaliação válida é obrigatória'),
  body('disponivel').optional().isBoolean().withMessage('Disponível deve ser booleano'),
  body('descricao').optional().isString()
], async (req, res) => {
  try {
    const erros = validationResult(req);
    if (!erros.isEmpty()) {
      return res.status(400).json({ erros: erros.array() });
    }

    const veiculoId = req.params.id;
    const veiculoAtualizado = await veiculoService.atualizar(veiculoId, req.body);

    res.json({
      mensagem: 'Veículo atualizado com sucesso',
      veiculo: veiculoAtualizado
    });
  } catch (erro) {
    console.error('Erro ao atualizar veículo:', erro);
    const status = erro.message === 'Veículo não encontrado' ? 404 :
                   erro.message.includes('placa') ? 400 :
                   erro.message.includes('Ano') ? 400 :
                   erro.message.includes('campo') ? 400 : 500;
    res.status(status).json({ erro: erro.message });
  }
});

// Deletar veículo (Apenas Admin)
router.delete('/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const veiculoId = req.params.id;
    await veiculoService.deletar(veiculoId);

    res.json({ mensagem: 'Veículo deletado com sucesso' });
  } catch (erro) {
    console.error('Erro ao deletar veículo:', erro);
    const status = erro.message === 'Veículo não encontrado' ? 404 :
                   erro.message.includes('locações ativas') ? 400 : 500;
    res.status(status).json({ erro: erro.message });
  }
});

module.exports = router;
