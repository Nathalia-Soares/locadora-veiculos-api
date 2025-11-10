const db = require('../config/database');

class VeiculoRepository {
  // Buscar veículo por ID
  async buscarPorId(id) {
    const [veiculos] = await db.execute(
      'SELECT * FROM veiculos WHERE id = ?',
      [id]
    );
    return veiculos[0];
  }

  // Buscar veículo por placa
  async buscarPorPlaca(placa) {
    const [veiculos] = await db.execute(
      'SELECT * FROM veiculos WHERE placa = ?',
      [placa]
    );
    return veiculos[0];
  }

  // Listar veículos com filtros
  async listar(filtros = {}) {
    const { marca, modelo, ano, precoMin, precoMax, disponivel } = filtros;
    
    let consulta = 'SELECT * FROM veiculos WHERE 1=1';
    const parametros = [];

    if (marca) {
      consulta += ' AND marca LIKE ?';
      parametros.push(`%${marca}%`);
    }

    if (modelo) {
      consulta += ' AND modelo LIKE ?';
      parametros.push(`%${modelo}%`);
    }

    if (ano) {
      consulta += ' AND ano = ?';
      parametros.push(ano);
    }

    if (precoMin !== undefined) {
      consulta += ' AND avaliacao >= ?';
      parametros.push(precoMin);
    }

    if (precoMax !== undefined) {
      consulta += ' AND avaliacao <= ?';
      parametros.push(precoMax);
    }

    if (disponivel !== undefined) {
      consulta += ' AND disponivel = ?';
      parametros.push(disponivel ? 1 : 0);
    }

    consulta += ' ORDER BY created_at DESC';

    const [veiculos] = await db.execute(consulta, parametros);
    return veiculos;
  }

  // Listar veículos com paginação
  async listarComPaginacao(filtros, limite, deslocamento) {
    const { marca, modelo, ano, precoMin, precoMax, disponivel } = filtros;
    
    let consulta = 'SELECT * FROM veiculos WHERE 1=1';
    const parametros = [];

    if (marca) {
      consulta += ' AND marca LIKE ?';
      parametros.push(`%${marca}%`);
    }

    if (modelo) {
      consulta += ' AND modelo LIKE ?';
      parametros.push(`%${modelo}%`);
    }

    if (ano) {
      consulta += ' AND ano = ?';
      parametros.push(ano);
    }

    if (precoMin !== undefined) {
      consulta += ' AND avaliacao >= ?';
      parametros.push(precoMin);
    }

    if (precoMax !== undefined) {
      consulta += ' AND avaliacao <= ?';
      parametros.push(precoMax);
    }

    if (disponivel !== undefined) {
      consulta += ' AND disponivel = ?';
      parametros.push(disponivel ? 1 : 0);
    }

    // Garantir que limite e deslocamento sejam números válidos e seguros
    const limiteNum = parseInt(limite) || 10;
    const deslocamentoNum = parseInt(deslocamento) || 0;
    
    consulta += ` ORDER BY created_at DESC LIMIT ${limiteNum} OFFSET ${deslocamentoNum}`;

    const [veiculos] = await db.execute(consulta, parametros);
    return veiculos;
  }

  // Contar veículos com filtros
  async contar(filtros = {}) {
    const { marca, modelo, ano, precoMin, precoMax, disponivel } = filtros;
    
    let consulta = 'SELECT COUNT(*) as total FROM veiculos WHERE 1=1';
    const parametros = [];

    if (marca) {
      consulta += ' AND marca LIKE ?';
      parametros.push(`%${marca}%`);
    }

    if (modelo) {
      consulta += ' AND modelo LIKE ?';
      parametros.push(`%${modelo}%`);
    }

    if (ano) {
      consulta += ' AND ano = ?';
      parametros.push(ano);
    }

    if (precoMin !== undefined) {
      consulta += ' AND avaliacao >= ?';
      parametros.push(precoMin);
    }

    if (precoMax !== undefined) {
      consulta += ' AND avaliacao <= ?';
      parametros.push(precoMax);
    }

    if (disponivel !== undefined) {
      consulta += ' AND disponivel = ?';
      parametros.push(disponivel ? 1 : 0);
    }

    const [resultado] = await db.execute(consulta, parametros);
    return resultado[0].total;
  }

  // Criar novo veículo
  async criar(dados) {
    const {
      marca, modelo, ano, placa, cor, tipo_combustivel,
      transmissao, avaliacao, descricao = '', disponivel = true
    } = dados;

    const [resultado] = await db.execute(
      `INSERT INTO veiculos (marca, modelo, ano, placa, cor, tipo_combustivel, transmissao, avaliacao, descricao, disponivel) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [marca, modelo, ano, placa, cor, tipo_combustivel, transmissao, avaliacao, descricao, disponivel ? 1 : 0]
    );
    return resultado.insertId;
  }

  // Atualizar veículo
  async atualizar(id, campos, valores) {
    const query = `UPDATE veiculos SET ${campos.join(', ')} WHERE id = ?`;
    await db.execute(query, [...valores, id]);
    return this.buscarPorId(id);
  }

  // Deletar veículo
  async deletar(id) {
    await db.execute('DELETE FROM veiculos WHERE id = ?', [id]);
  }

  // Verificar se veículo tem locações ativas
  async temLocacoesAtivas(id) {
    const [locacoes] = await db.execute(
      'SELECT id FROM locacoes WHERE veiculo_id = ? AND status IN ("ativa", "pendente")',
      [id]
    );
    return locacoes.length > 0;
  }

  // Buscar veículos disponíveis para período
  async buscarDisponiveisPorPeriodo(dataInicio, dataFim) {
    const [veiculos] = await db.execute(`
      SELECT v.* FROM veiculos v
      WHERE v.disponivel = 1
      AND v.id NOT IN (
        SELECT l.veiculo_id FROM locacoes l
        WHERE l.status IN ('pendente', 'ativa')
        AND (
          (l.data_inicio <= ? AND l.data_fim > ?) OR
          (l.data_inicio < ? AND l.data_fim >= ?) OR
          (l.data_inicio >= ? AND l.data_fim <= ?)
        )
      )
      ORDER BY v.avaliacao ASC
    `, [dataInicio, dataInicio, dataFim, dataFim, dataInicio, dataFim]);
    return veiculos;
  }
}

module.exports = new VeiculoRepository();
