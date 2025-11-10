const db = require('../config/database');

class ClienteRepository {
  // Buscar cliente por email
  async buscarPorEmail(email) {
    const [clientes] = await db.execute(
      'SELECT * FROM clientes WHERE email = ?',
      [email]
    );
    return clientes[0];
  }

  // Buscar cliente por CPF
  async buscarPorCpf(cpf) {
    const [clientes] = await db.execute(
      'SELECT * FROM clientes WHERE cpf = ?',
      [cpf]
    );
    return clientes[0];
  }

  // Buscar cliente por ID
  async buscarPorId(id) {
    const [clientes] = await db.execute(
      'SELECT id, nome, email, telefone, cpf, endereco, tipo_usuario, created_at FROM clientes WHERE id = ?',
      [id]
    );
    return clientes[0];
  }

  // Buscar cliente completo por ID (com senha)
  async buscarCompletoPorId(id) {
    const [clientes] = await db.execute(
      'SELECT * FROM clientes WHERE id = ?',
      [id]
    );
    return clientes[0];
  }

  // Listar todos os clientes
  async listarTodos() {
    const [clientes] = await db.execute(
      'SELECT id, nome, email, telefone, cpf, endereco, tipo_usuario, created_at FROM clientes ORDER BY created_at DESC'
    );
    return clientes;
  }

  // Criar novo cliente
  async criar(dados) {
    const { nome, email, senha, telefone, cpf, endereco, tipo_usuario = 'cliente' } = dados;
    const [resultado] = await db.execute(
      'INSERT INTO clientes (nome, email, senha, telefone, cpf, endereco, tipo_usuario) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [nome, email, senha, telefone, cpf, endereco, tipo_usuario]
    );
    return resultado.insertId;
  }

  // Atualizar cliente
  async atualizar(id, campos, valores) {
    const query = `UPDATE clientes SET ${campos.join(', ')} WHERE id = ?`;
    await db.execute(query, [...valores, id]);
    return this.buscarPorId(id);
  }

  // Deletar cliente
  async deletar(id) {
    await db.execute('DELETE FROM clientes WHERE id = ?', [id]);
  }

  // Verificar se cliente tem locações ativas
  async temLocacoesAtivas(id) {
    const [locacoes] = await db.execute(
      'SELECT id FROM locacoes WHERE cliente_id = ? AND status IN ("ativa", "pendente")',
      [id]
    );
    return locacoes.length > 0;
  }

  // Buscar histórico de locações do cliente
  async buscarHistoricoLocacoes(clienteId) {
    const [locacoes] = await db.execute(`
      SELECT 
        l.*,
        v.marca,
        v.modelo,
        v.ano,
        v.placa
      FROM locacoes l
      JOIN veiculos v ON l.veiculo_id = v.id
      WHERE l.cliente_id = ?
      ORDER BY l.created_at DESC
    `, [clienteId]);
    return locacoes;
  }
}

module.exports = new ClienteRepository();
