const mysql = require('mysql2/promise');

const dbConfig = {
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl: {
    rejectUnauthorized: false // Para Azure MySQL
  },
  connectionLimit: 10,
  acquireTimeout: 60000,
  timeout: 60000,
  reconnect: true,
  multipleStatements: true
};

// Criar pool de conexões
const pool = mysql.createPool(dbConfig);

// SQL para criar as tabelas
const criarTabelas = async () => {
  const sqlTabelas = `
    -- Tabela: clientes
    -- Armazena informações de clientes, incluindo credenciais de login
    CREATE TABLE IF NOT EXISTS clientes (
        id INT AUTO_INCREMENT PRIMARY KEY,
        nome VARCHAR(255) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        senha VARCHAR(255) NOT NULL,
        telefone VARCHAR(20) NOT NULL,
        cpf VARCHAR(14) UNIQUE NOT NULL,
        endereco TEXT NOT NULL,
        tipo_usuario ENUM('cliente', 'admin') DEFAULT 'cliente',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    );

    -- Tabela: veiculos
    -- Armazena informações sobre os veículos disponíveis para locação
    CREATE TABLE IF NOT EXISTS veiculos (
        id INT AUTO_INCREMENT PRIMARY KEY,
        marca VARCHAR(100) NOT NULL,
        modelo VARCHAR(100) NOT NULL,
        ano INT NOT NULL,
        placa VARCHAR(10) UNIQUE NOT NULL,
        cor VARCHAR(50) NOT NULL,
        tipo_combustivel VARCHAR(50) NOT NULL,
        transmissao VARCHAR(50) NOT NULL,
        avaliacao DECIMAL(10, 2) NOT NULL,
        descricao TEXT,
        disponivel BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    );

    -- Tabela: locacoes
    -- Armazena as informações de locações, relacionando clientes e veículos
    CREATE TABLE IF NOT EXISTS locacoes (
        id INT AUTO_INCREMENT PRIMARY KEY,
        cliente_id INT NOT NULL,
        veiculo_id INT NOT NULL,
        data_inicio DATE NOT NULL,
        data_fim DATE NOT NULL,
        valor_total DECIMAL(10, 2) NOT NULL,
        status ENUM('pendente', 'ativa', 'concluida', 'cancelada') DEFAULT 'pendente',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

        FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE CASCADE,
        FOREIGN KEY (veiculo_id) REFERENCES veiculos(id) ON DELETE CASCADE
    );
  `;

  try {
    await pool.query(sqlTabelas);
    console.log('Tabelas criadas/verificadas com sucesso!');
  } catch (error) {
    console.error('Erro ao criar tabelas:', error.message);
  }
};

// Testar conexão e criar tabelas
const inicializarBancoDados = async () => {
  try {
    const connection = await pool.getConnection();
    console.log('Conectado ao banco de dados Azure MySQL com sucesso!');
    connection.release();
    
    // Criar tabelas após conexão bem-sucedida
    await criarTabelas();
  } catch (error) {
    console.error('Erro ao conectar ao banco de dados:', error.message);
  }
};

// Inicializar banco de dados
inicializarBancoDados();

module.exports = pool;