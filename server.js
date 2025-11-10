const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

// Importar controllers
const veiculoController = require('./controllers/veiculoController');
const clienteController = require('./controllers/clienteController');
const locacaoController = require('./controllers/locacaoController');
const authController = require('./controllers/authController');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware de segurança
app.use(helmet());

// Limitação de taxa
const limitador = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 100 // limitar cada IP a 100 requisições por windowMs
});
app.use(limitador);

// Configuração CORS
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  credentials: true
}));

// Middleware de parsing do corpo
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Rotas
app.use('/api/auth', authController);
app.use('/api/veiculos', veiculoController);
app.use('/api/clientes', clienteController);
app.use('/api/locacoes', locacaoController);

// Endpoint de verificação de saúde
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    mensagem: 'API de Locadora de Veículos está rodando',
    timestamp: new Date().toISOString()
  });
});

// Middleware de tratamento de erros
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ 
    erro: 'Algo deu errado!',
    mensagem: process.env.NODE_ENV === 'development' ? err.message : 'Erro interno do servidor'
  });
});

// Tratador 404
app.use('*', (req, res) => {
  res.status(404).json({ erro: 'Rota não encontrada' });
});

app.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`);
  console.log(`Ambiente: ${process.env.NODE_ENV}`);
});
