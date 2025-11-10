# 🚗 API Locadora de Veículos

API RESTful para sistema de locação de veículos desenvolvida com Node.js, Express e MySQL (Azure).

## 📋 Índice

- [Sobre o Projeto](#sobre-o-projeto)
- [Tecnologias Utilizadas](#tecnologias-utilizadas)
- [Pré-requisitos](#pré-requisitos)
- [Instalação](#instalação)
- [Configuração](#configuração)
- [Executando o Projeto](#executando-o-projeto)
- [Estrutura do Projeto](#estrutura-do-projeto)
- [Endpoints da API](#endpoints-da-api)
- [Refatoração](#refatoração)
- [Licença](#licença)

## 📖 Sobre o Projeto

Sistema backend para gerenciamento de locadora de veículos que permite:
- Cadastro e autenticação de usuários (clientes e administradores)
- Gerenciamento de veículos (CRUD completo)
- Sistema de locações com validação de disponibilidade
- Consulta de veículos disponíveis por período
- Histórico de locações por cliente

## 🚀 Tecnologias Utilizadas

- **Node.js** - Ambiente de execução JavaScript
- **Express.js** - Framework web
- **MySQL** - Banco de dados (Azure MySQL)
- **JWT** - Autenticação e autorização
- **bcryptjs** - Criptografia de senhas
- **express-validator** - Validação de dados
- **helmet** - Segurança HTTP
- **cors** - Controle de acesso
- **dotenv** - Variáveis de ambiente

## 📦 Pré-requisitos

- Node.js v14 ou superior
- npm ou yarn
- MySQL 8.0 ou superior (local ou Azure)
- Git

## 🔧 Instalação

1. Clone o repositório:
```bash
git clone https://github.com/Nathalia-Soares/CN01-P1-backend.git
cd CN01-P1-backend
```

2. Instale as dependências:
```bash
npm install
```

## ⚙️ Configuração

1. Copie o arquivo de exemplo de variáveis de ambiente:
```bash
cp .env.example .env
```

2. Edite o arquivo `.env` com suas configurações:
```env
DB_HOST=seu-servidor.mysql.database.azure.com
DB_PORT=3306
DB_USER=seu-usuario
DB_PASSWORD=sua-senha
DB_NAME=locadora_veiculos_db
JWT_SECRET=seu-jwt-secret-seguro
JWT_EXPIRES_IN=7d
NODE_ENV=development
PORT=5000
CORS_ORIGIN=http://localhost:3000
```

3. As tabelas do banco de dados serão criadas automaticamente na primeira execução.

## ▶️ Executando o Projeto

### Desenvolvimento
```bash
npm run dev
```

### Produção
```bash
npm start
```

O servidor estará rodando em `http://localhost:5000`

## 📁 Estrutura do Projeto

```
CN01-P1-backend/
├── config/
│   └── database.js          # Configuração do banco de dados
├── middleware/
│   └── auth.js              # Middleware de autenticação
├── routes/
│   ├── authRoutes.js        # Rotas de autenticação
│   ├── clienteRoutes.js     # Rotas de clientes
│   ├── veiculoRoutes.js     # Rotas de veículos
│   └── locacaoRoutes.js     # Rotas de locações
├── .env.example             # Exemplo de variáveis de ambiente
├── .gitignore              # Arquivos ignorados pelo Git
├── Dockerfile              # Configuração Docker
├── package.json            # Dependências do projeto
├── server.js               # Arquivo principal
├── REFATORACAO.md          # Documentação da refatoração
├── MAPEAMENTO.md           # Mapeamento de mudanças
├── migracao.sql            # Script de migração de dados
├── dados-teste.sql         # Dados de exemplo
└── README.md               # Este arquivo
```

## 🌐 Endpoints da API

### Autenticação
- `POST /api/auth/register` - Registrar novo cliente
- `POST /api/auth/login` - Login de usuário

### Clientes
- `GET /api/clientes` - Listar todos os clientes (Admin)
- `GET /api/clientes/:id` - Buscar cliente por ID
- `GET /api/clientes/:id/locacoes` - Histórico de locações do cliente
- `GET /api/clientes/me/profile` - Perfil do usuário logado
- `PUT /api/clientes/:id` - Atualizar dados do cliente
- `DELETE /api/clientes/:id` - Deletar cliente (Admin)

### Veículos
- `GET /api/veiculos` - Listar todos os veículos (com filtros)
- `GET /api/veiculos/:id` - Buscar veículo por ID
- `POST /api/veiculos` - Cadastrar novo veículo (Admin)
- `PUT /api/veiculos/:id` - Atualizar veículo (Admin)
- `DELETE /api/veiculos/:id` - Deletar veículo (Admin)

### Locações
- `GET /api/locacoes` - Listar todas as locações (Admin)
- `GET /api/locacoes/:id` - Buscar locação por ID
- `GET /api/locacoes/available-vehicles` - Veículos disponíveis por período
- `POST /api/locacoes` - Criar nova locação
- `PUT /api/locacoes/:id/status` - Atualizar status da locação (Admin)
- `PUT /api/locacoes/:id/cancel` - Cancelar locação

### Health Check
- `GET /api/health` - Verificar status da API

## 📝 Exemplos de Uso

### Registrar Novo Cliente
```bash
POST /api/auth/register
Content-Type: application/json

{
  "nome": "João Silva",
  "email": "joao@example.com",
  "senha": "senha123",
  "telefone": "11999999999",
  "cpf": "12345678900",
  "endereco": "Rua Exemplo, 123"
}
```

### Login
```bash
POST /api/auth/login
Content-Type: application/json

{
  "email": "joao@example.com",
  "senha": "senha123"
}
```

### Criar Locação (requer autenticação)
```bash
POST /api/locacoes
Authorization: Bearer {seu-token-jwt}
Content-Type: application/json

{
  "veiculo_id": 1,
  "data_inicio": "2025-11-15",
  "data_fim": "2025-11-20"
}
```

## 🔄 Refatoração

Este projeto passou por uma refatoração completa em novembro de 2025:

- ✅ Tradução completa para português
- ✅ Atualização da estrutura do banco de dados
- ✅ Renomeação de tabelas, campos e variáveis
- ✅ Criação automática de tabelas
- ✅ Scripts de migração de dados
- ✅ Dados de teste

Para mais detalhes, consulte:
- [REFATORACAO.md](REFATORACAO.md) - Guia completo de refatoração
- [MAPEAMENTO.md](MAPEAMENTO.md) - Mapeamento de todas as mudanças
- [migracao.sql](migracao.sql) - Script de migração de dados
- [dados-teste.sql](dados-teste.sql) - Dados de exemplo

## 🗄️ Estrutura do Banco de Dados

### Tabela: clientes
- id, nome, email, senha, telefone, cpf, endereco, tipo_usuario
- tipo_usuario: 'cliente' ou 'admin'

### Tabela: veiculos
- id, marca, modelo, ano, placa, cor, tipo_combustivel, transmissao, avaliacao, descricao, disponivel

### Tabela: locacoes
- id, cliente_id, veiculo_id, data_inicio, data_fim, valor_total, status
- status: 'pendente', 'ativa', 'concluida', 'cancelada'

## 🔐 Autenticação e Autorização

A API utiliza JWT (JSON Web Tokens) para autenticação. Para acessar rotas protegidas:

1. Faça login para obter o token
2. Inclua o token no header de todas as requisições protegidas:
```
Authorization: Bearer {seu-token-jwt}
```

Algumas rotas requerem privilégios de administrador (`tipo_usuario: 'admin'`).

## 🛡️ Segurança

- Senhas criptografadas com bcrypt (salt rounds: 12)
- Helmet para headers HTTP seguros
- Rate limiting para prevenir ataques de força bruta
- CORS configurável
- Validação de dados em todas as entradas
- SQL injection prevention com prepared statements

## 📊 Dados de Teste

Para popular o banco com dados de exemplo, execute:
```bash
mysql -u seu-usuario -p seu-banco < dados-teste.sql
```

Credenciais de teste:
- **Admin:** admin@locadora.com / senha123
- **Cliente:** joao@example.com / senha123

## 🐛 Tratamento de Erros

A API retorna erros no formato:
```json
{
  "erro": "Mensagem de erro descritiva"
}
```

Códigos de status HTTP:
- 200: Sucesso
- 201: Criado com sucesso
- 400: Requisição inválida
- 401: Não autenticado
- 403: Não autorizado
- 404: Não encontrado
- 500: Erro interno do servidor

## 📄 Licença

Este projeto é parte de um trabalho acadêmico.

---

**Desenvolvido para:** Faculdade - Dev Mobile II  
**Período:** 5º Semestre  
**Ano:** 2025
