const bcrypt = require('bcryptjs');
const clienteRepository = require('../repositories/clienteRepository');

class ClienteService {
  // Listar todos os clientes
  async listarTodos() {
    return await clienteRepository.listarTodos();
  }

  // Buscar cliente por ID
  async buscarPorId(id) {
    const cliente = await clienteRepository.buscarPorId(id);
    if (!cliente) {
      throw new Error('Cliente não encontrado');
    }
    return cliente;
  }

  // Buscar histórico de locações do cliente
  async buscarHistoricoLocacoes(clienteId) {
    const cliente = await clienteRepository.buscarPorId(clienteId);
    if (!cliente) {
      throw new Error('Cliente não encontrado');
    }
    return await clienteRepository.buscarHistoricoLocacoes(clienteId);
  }

  // Atualizar perfil do cliente
  async atualizar(id, dados) {
    const { nome, email, telefone, endereco, senha } = dados;

    // Verificar se cliente existe
    const clienteExistente = await clienteRepository.buscarCompletoPorId(id);
    if (!clienteExistente) {
      throw new Error('Cliente não encontrado');
    }

    // Verificar se novo email já está em uso
    if (email && email !== clienteExistente.email) {
      const clienteComEmail = await clienteRepository.buscarPorEmail(email);
      if (clienteComEmail && clienteComEmail.id !== id) {
        throw new Error('Email já está em uso');
      }
    }

    // Preparar campos para atualização
    const camposAtualizacao = [];
    const valoresAtualizacao = [];

    if (nome !== undefined) {
      camposAtualizacao.push('nome = ?');
      valoresAtualizacao.push(nome);
    }

    if (email !== undefined) {
      camposAtualizacao.push('email = ?');
      valoresAtualizacao.push(email);
    }

    if (telefone !== undefined) {
      camposAtualizacao.push('telefone = ?');
      valoresAtualizacao.push(telefone);
    }

    if (endereco !== undefined) {
      camposAtualizacao.push('endereco = ?');
      valoresAtualizacao.push(endereco);
    }

    // Atualizar senha se fornecida
    if (senha) {
      const senhaHash = await bcrypt.hash(senha, 12);
      camposAtualizacao.push('senha = ?');
      valoresAtualizacao.push(senhaHash);
    }

    if (camposAtualizacao.length === 0) {
      throw new Error('Nenhum campo válido para atualizar');
    }

    return await clienteRepository.atualizar(id, camposAtualizacao, valoresAtualizacao);
  }

  // Deletar cliente
  async deletar(id) {
    // Verificar se cliente existe
    const cliente = await clienteRepository.buscarPorId(id);
    if (!cliente) {
      throw new Error('Cliente não encontrado');
    }

    // Verificar se tem locações ativas
    const temLocacoesAtivas = await clienteRepository.temLocacoesAtivas(id);
    if (temLocacoesAtivas) {
      throw new Error('Não é possível deletar cliente com locações ativas');
    }

    await clienteRepository.deletar(id);
  }

  // Verificar permissão de acesso
  verificarPermissao(usuarioLogado, clienteId) {
    if (usuarioLogado.tipo_usuario !== 'admin' && usuarioLogado.id !== parseInt(clienteId)) {
      throw new Error('Acesso negado');
    }
  }
}

module.exports = new ClienteService();
