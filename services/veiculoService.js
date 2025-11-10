const veiculoRepository = require('../repositories/veiculoRepository');

class VeiculoService {
  // Listar veículos com filtros e paginação
  async listar(filtros = {}, pagina = 1, limite = 10) {
    // Validar e processar filtros
    const filtrosProcessados = this.processarFiltros(filtros);

    // Calcular paginação
    const paginaNum = Math.max(1, parseInt(pagina) || 1);
    const limiteNum = Math.max(1, Math.min(100, parseInt(limite) || 10));
    const deslocamento = (paginaNum - 1) * limiteNum;

    // Buscar veículos e total
    const veiculos = await veiculoRepository.listarComPaginacao(filtrosProcessados, limiteNum, deslocamento);
    const total = await veiculoRepository.contar(filtrosProcessados);

    return {
      veiculos,
      paginacao: {
        pagina: paginaNum,
        limite: limiteNum,
        total,
        paginas: Math.ceil(total / limiteNum)
      }
    };
  }

  // Buscar veículo por ID
  async buscarPorId(id) {
    const veiculo = await veiculoRepository.buscarPorId(id);
    if (!veiculo) {
      throw new Error('Veículo não encontrado');
    }
    return veiculo;
  }

  // Criar novo veículo
  async criar(dados) {
    const { placa } = dados;

    // Verificar se placa já existe
    const veiculoExistente = await veiculoRepository.buscarPorPlaca(placa);
    if (veiculoExistente) {
      throw new Error('Veículo com esta placa já existe');
    }

    // Validar ano
    const anoAtual = new Date().getFullYear();
    if (dados.ano < 1900 || dados.ano > anoAtual + 1) {
      throw new Error('Ano do veículo inválido');
    }

    const veiculoId = await veiculoRepository.criar(dados);
    return await veiculoRepository.buscarPorId(veiculoId);
  }

  // Atualizar veículo
  async atualizar(id, dados) {
    // Verificar se veículo existe
    const veiculoExistente = await veiculoRepository.buscarPorId(id);
    if (!veiculoExistente) {
      throw new Error('Veículo não encontrado');
    }

    // Verificar se nova placa já está em uso
    if (dados.placa && dados.placa !== veiculoExistente.placa) {
      const veiculoComPlaca = await veiculoRepository.buscarPorPlaca(dados.placa);
      if (veiculoComPlaca && veiculoComPlaca.id !== id) {
        throw new Error('Veículo com esta placa já existe');
      }
    }

    // Validar ano se fornecido
    if (dados.ano) {
      const anoAtual = new Date().getFullYear();
      if (dados.ano < 1900 || dados.ano > anoAtual + 1) {
        throw new Error('Ano do veículo inválido');
      }
    }

    // Preparar campos para atualização
    const camposAtualizacao = [];
    const valoresAtualizacao = [];

    const camposPermitidos = [
      'marca', 'modelo', 'ano', 'placa', 'cor', 
      'tipo_combustivel', 'transmissao', 'avaliacao', 
      'descricao', 'disponivel'
    ];

    camposPermitidos.forEach(campo => {
      if (dados[campo] !== undefined) {
        camposAtualizacao.push(`${campo} = ?`);
        valoresAtualizacao.push(dados[campo]);
      }
    });

    if (camposAtualizacao.length === 0) {
      throw new Error('Nenhum campo válido para atualizar');
    }

    return await veiculoRepository.atualizar(id, camposAtualizacao, valoresAtualizacao);
  }

  // Deletar veículo
  async deletar(id) {
    // Verificar se veículo existe
    const veiculo = await veiculoRepository.buscarPorId(id);
    if (!veiculo) {
      throw new Error('Veículo não encontrado');
    }

    // Verificar se tem locações ativas
    const temLocacoesAtivas = await veiculoRepository.temLocacoesAtivas(id);
    if (temLocacoesAtivas) {
      throw new Error('Não é possível deletar veículo com locações ativas');
    }

    await veiculoRepository.deletar(id);
  }

  // Buscar veículos disponíveis para período
  async buscarDisponiveisPorPeriodo(dataInicio, dataFim) {
    // Validar datas
    const inicio = new Date(dataInicio);
    const fim = new Date(dataFim);
    const agora = new Date();

    if (inicio < agora) {
      throw new Error('Data de início não pode estar no passado');
    }

    if (fim <= inicio) {
      throw new Error('Data de fim deve ser posterior à data de início');
    }

    const veiculos = await veiculoRepository.buscarDisponiveisPorPeriodo(dataInicio, dataFim);

    // Calcular custo para cada veículo
    const dias = Math.ceil((fim - inicio) / (1000 * 60 * 60 * 24));
    const veiculosComCusto = veiculos.map(veiculo => ({
      ...veiculo,
      dias_locacao: dias,
      custo_total: dias * veiculo.avaliacao
    }));

    return {
      veiculos: veiculosComCusto,
      periodo_locacao: {
        data_inicio: dataInicio,
        data_fim: dataFim,
        dias
      }
    };
  }

  // Processar filtros
  processarFiltros(filtros) {
    const processados = {};

    if (filtros.marca && typeof filtros.marca === 'string' && filtros.marca.trim() !== '') {
      processados.marca = filtros.marca.trim();
    }

    if (filtros.modelo && typeof filtros.modelo === 'string' && filtros.modelo.trim() !== '') {
      processados.modelo = filtros.modelo.trim();
    }

    if (filtros.ano) {
      const ano = parseInt(filtros.ano);
      const anoAtual = new Date().getFullYear();
      if (!isNaN(ano) && ano > 1900 && ano <= anoAtual + 1) {
        processados.ano = ano;
      }
    }

    if (filtros.precoMin !== undefined) {
      const precoMin = parseFloat(filtros.precoMin);
      if (!isNaN(precoMin) && precoMin >= 0) {
        processados.precoMin = precoMin;
      }
    }

    if (filtros.precoMax !== undefined) {
      const precoMax = parseFloat(filtros.precoMax);
      if (!isNaN(precoMax) && precoMax >= 0) {
        processados.precoMax = precoMax;
      }
    }

    if (filtros.disponivel !== undefined && filtros.disponivel !== null && filtros.disponivel !== '') {
      const disponivelStr = String(filtros.disponivel).toLowerCase().trim();
      if (disponivelStr === 'true' || disponivelStr === '1') {
        processados.disponivel = true;
      } else if (disponivelStr === 'false' || disponivelStr === '0') {
        processados.disponivel = false;
      }
    }

    return processados;
  }
}

module.exports = new VeiculoService();
