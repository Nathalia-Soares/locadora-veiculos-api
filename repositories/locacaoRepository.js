const db = require('../config/database');

class LocacaoRepository {
  // Buscar locação por ID
  async buscarPorId(id) {
    const [locacoes] = await db.execute(`
      SELECT 
        l.*,
        c.nome as nome_cliente,
        c.email as email_cliente,
        c.telefone as telefone_cliente,
        v.marca,
        v.modelo,
        v.ano,
        v.placa,
        v.cor,
        v.tipo_combustivel,
        v.transmissao
      FROM locacoes l
      JOIN clientes c ON l.cliente_id = c.id
      JOIN veiculos v ON l.veiculo_id = v.id
      WHERE l.id = ?
    `, [id]);
    return locacoes[0];
  }

  // Buscar locação simples por ID (sem joins)
  async buscarSimplesPorId(id) {
    const [locacoes] = await db.execute(
      'SELECT * FROM locacoes WHERE id = ?',
      [id]
    );
    return locacoes[0];
  }

  // Listar todas as locações com filtros
  async listar(filtros = {}) {
    const { status } = filtros;
    
    let consulta = `
      SELECT 
        l.*,
        c.nome as nome_cliente,
        c.email as email_cliente,
        v.marca,
        v.modelo,
        v.ano,
        v.placa
      FROM locacoes l
      JOIN clientes c ON l.cliente_id = c.id
      JOIN veiculos v ON l.veiculo_id = v.id
      WHERE 1=1
    `;
    const parametros = [];

    if (status) {
      consulta += ' AND l.status = ?';
      parametros.push(status);
    }

    consulta += ' ORDER BY l.created_at DESC';

    const [locacoes] = await db.execute(consulta, parametros);
    return locacoes;
  }

  // Listar locações com paginação
  async listarComPaginacao(filtros, limite, deslocamento) {
    const { status } = filtros;
    
    // Garantir que limite e deslocamento sejam números
    const limiteNum = parseInt(limite) || 10;
    const deslocamentoNum = parseInt(deslocamento) || 0;
    
    let consulta = `
      SELECT 
        l.*,
        c.nome as nome_cliente,
        c.email as email_cliente,
        v.marca,
        v.modelo,
        v.ano,
        v.placa
      FROM locacoes l
      JOIN clientes c ON l.cliente_id = c.id
      JOIN veiculos v ON l.veiculo_id = v.id
      WHERE 1=1
    `;
    const parametros = [];

    if (status) {
      consulta += ' AND l.status = ?';
      parametros.push(status);
    }

    consulta += ` ORDER BY l.created_at DESC LIMIT ${limiteNum} OFFSET ${deslocamentoNum}`;

    const [locacoes] = await db.execute(consulta, parametros);
    return locacoes;
  }

  // Contar locações com filtros
  async contar(filtros = {}) {
    const { status } = filtros;
    
    let consulta = 'SELECT COUNT(*) as total FROM locacoes WHERE 1=1';
    const parametros = [];

    if (status) {
      consulta += ' AND status = ?';
      parametros.push(status);
    }

    const [resultado] = await db.execute(consulta, parametros);
    return resultado[0].total;
  }

  // Converter data para formato MySQL
  formatarDataMySQL(data) {
    const d = new Date(data);
    const ano = d.getFullYear();
    const mes = String(d.getMonth() + 1).padStart(2, '0');
    const dia = String(d.getDate()).padStart(2, '0');
    const hora = String(d.getHours()).padStart(2, '0');
    const minuto = String(d.getMinutes()).padStart(2, '0');
    const segundo = String(d.getSeconds()).padStart(2, '0');
    return `${ano}-${mes}-${dia} ${hora}:${minuto}:${segundo}`;
  }

  // Criar nova locação
  async criar(dados) {
    const { cliente_id, veiculo_id, data_inicio, data_fim, valor_total, status = 'pendente' } = dados;
    
    // Converter datas para formato MySQL
    const dataInicioFormatada = this.formatarDataMySQL(data_inicio);
    const dataFimFormatada = this.formatarDataMySQL(data_fim);
    
    const [resultado] = await db.execute(
      'INSERT INTO locacoes (cliente_id, veiculo_id, data_inicio, data_fim, valor_total, status) VALUES (?, ?, ?, ?, ?, ?)',
      [cliente_id, veiculo_id, dataInicioFormatada, dataFimFormatada, valor_total, status]
    );
    return resultado.insertId;
  }

  // Atualizar status da locação
  async atualizarStatus(id, status) {
    await db.execute(
      'UPDATE locacoes SET status = ? WHERE id = ?',
      [status, id]
    );
    return this.buscarPorId(id);
  }

  // Verificar conflitos de locação
  async verificarConflito(veiculoId, dataInicio, dataFim, locacaoIdExcluir = null) {
    // Converter datas para formato MySQL
    const dataInicioFormatada = this.formatarDataMySQL(dataInicio);
    const dataFimFormatada = this.formatarDataMySQL(dataFim);
    
    let consulta = `
      SELECT id FROM locacoes 
      WHERE veiculo_id = ? 
      AND status IN ('pendente', 'ativa')
      AND (
        (data_inicio <= ? AND data_fim > ?) OR
        (data_inicio < ? AND data_fim >= ?) OR
        (data_inicio >= ? AND data_fim <= ?)
      )
    `;
    const parametros = [veiculoId, dataInicioFormatada, dataInicioFormatada, dataFimFormatada, dataFimFormatada, dataInicioFormatada, dataFimFormatada];

    if (locacaoIdExcluir) {
      consulta += ' AND id != ?';
      parametros.push(locacaoIdExcluir);
    }

    const [locacoes] = await db.execute(consulta, parametros);
    return locacoes.length > 0;
  }
}

module.exports = new LocacaoRepository();
