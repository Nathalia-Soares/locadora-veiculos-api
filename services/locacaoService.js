const locacaoRepository = require('../repositories/locacaoRepository');
const veiculoRepository = require('../repositories/veiculoRepository');
const clienteRepository = require('../repositories/clienteRepository');

class LocacaoService {
  // Listar locações com filtros e paginação
  async listar(filtros = {}, pagina = 1, limite = 10) {
    const paginaNum = Math.max(1, parseInt(pagina) || 1);
    const limiteNum = Math.max(1, Math.min(100, parseInt(limite) || 10));
    const deslocamento = (paginaNum - 1) * limiteNum;

    const locacoes = await locacaoRepository.listarComPaginacao(filtros, limiteNum, deslocamento);
    const total = await locacaoRepository.contar(filtros);

    return {
      locacoes,
      paginacao: {
        pagina: paginaNum,
        limite: limiteNum,
        total,
        paginas: Math.ceil(total / limiteNum)
      }
    };
  }

  // Buscar locação por ID
  async buscarPorId(id) {
    const locacao = await locacaoRepository.buscarPorId(id);
    if (!locacao) {
      throw new Error('Locação não encontrada');
    }
    return locacao;
  }

  // Criar nova locação
  async criar(dados, usuarioId) {
    const { veiculo_id, data_inicio, data_fim } = dados;

    // Validar datas
    const dataInicio = new Date(data_inicio);
    const dataFim = new Date(data_fim);
    const agora = new Date();

    // Permitir pequena tolerância para diferenças de relógio entre cliente/servidor
    // e registrar valores para diagnosticar problemas de discrepância de horário.
    const TOLERANCIA_MS = 10 * 60 * 1000; // 10 minutos (aumentado temporariamente)

    try {
      const diffMs = agora.getTime() - dataInicio.getTime();
      const diffMin = Math.round(diffMs / 60000);
      console.log('[LocacaoService] data_inicio recebido =', data_inicio);
      console.log('[LocacaoService] dataInicio (ISO) =', isNaN(dataInicio.getTime()) ? 'Invalid Date' : dataInicio.toISOString());
      console.log('[LocacaoService] agora (ISO) =', agora.toISOString());
      console.log('[LocacaoService] diferença (min) =', diffMin);
    } catch (e) {
      console.warn('[LocacaoService] falha ao logar datas', e.message);
    }

    if (dataInicio.getTime() + TOLERANCIA_MS < agora.getTime()) {
      throw new Error('Data de início não pode estar no passado');
    }

    if (dataFim <= dataInicio) {
      throw new Error('Data de fim deve ser posterior à data de início');
    }

    // Verificar se veículo existe e está disponível
    const veiculo = await veiculoRepository.buscarPorId(veiculo_id);
    if (!veiculo) {
      throw new Error('Veículo não encontrado');
    }

    if (!veiculo.disponivel) {
      throw new Error('Veículo não está disponível');
    }

    // Verificar conflitos de locação
    const temConflito = await locacaoRepository.verificarConflito(veiculo_id, data_inicio, data_fim);
    if (temConflito) {
      throw new Error('Veículo não está disponível para as datas selecionadas');
    }

    // Calcular valor total
    const dias = Math.ceil((dataFim - dataInicio) / (1000 * 60 * 60 * 24));
    const valor_total = dias * veiculo.avaliacao;

    // Criar locação
    const locacaoId = await locacaoRepository.criar({
      cliente_id: usuarioId,
      veiculo_id,
      data_inicio,
      data_fim,
      valor_total,
      status: 'pendente'
    });

    return await locacaoRepository.buscarPorId(locacaoId);
  }

  // Atualizar status da locação
  async atualizarStatus(id, novoStatus) {
    // Verificar se locação existe
    const locacao = await locacaoRepository.buscarSimplesPorId(id);
    if (!locacao) {
      throw new Error('Locação não encontrada');
    }

    // Validar transição de status
    const transicoesValidas = {
      'pendente': ['ativa', 'cancelada'],
      'ativa': ['concluida', 'cancelada'],
      'concluida': [],
      'cancelada': []
    };

    if (!transicoesValidas[locacao.status].includes(novoStatus)) {
      throw new Error(`Não é possível alterar status de ${locacao.status} para ${novoStatus}`);
    }

    return await locacaoRepository.atualizarStatus(id, novoStatus);
  }

  // Cancelar locação
  async cancelar(id, usuarioLogado) {
    // Verificar se locação existe
    const locacao = await locacaoRepository.buscarSimplesPorId(id);
    if (!locacao) {
      throw new Error('Locação não encontrada');
    }

    // Verificar permissão
    if (usuarioLogado.tipo_usuario !== 'admin' && usuarioLogado.id !== locacao.cliente_id) {
      throw new Error('Acesso negado');
    }

    // Verificar se locação pode ser cancelada
    if (locacao.status === 'concluida' || locacao.status === 'cancelada') {
      throw new Error('Não é possível cancelar esta locação');
    }

    // Verificar regra de 24 horas
    const dataInicio = new Date(locacao.data_inicio);
    const agora = new Date();
    const horasAteInicio = (dataInicio - agora) / (1000 * 60 * 60);

    if (horasAteInicio < 24 && usuarioLogado.tipo_usuario !== 'admin') {
      throw new Error('Não é possível cancelar locação com menos de 24 horas antes da data de início');
    }

    return await locacaoRepository.atualizarStatus(id, 'cancelada');
  }

  // Verificar permissão de acesso
  verificarPermissao(usuarioLogado, locacao) {
    if (usuarioLogado.tipo_usuario !== 'admin' && usuarioLogado.id !== locacao.cliente_id) {
      throw new Error('Acesso negado');
    }
  }
}

module.exports = new LocacaoService();
