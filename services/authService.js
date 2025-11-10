const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const clienteRepository = require('../repositories/clienteRepository');

class AuthService {
  // Registrar novo cliente
  async registrar(dados) {
    const { nome, email, senha, telefone, cpf, endereco } = dados;

    // Verificar se usuário já existe
    const usuarioExistentePorEmail = await clienteRepository.buscarPorEmail(email);
    if (usuarioExistentePorEmail) {
      throw new Error('Email já está em uso');
    }

    const usuarioExistentePorCpf = await clienteRepository.buscarPorCpf(cpf);
    if (usuarioExistentePorCpf) {
      throw new Error('CPF já está cadastrado');
    }

    // Hash da senha
    const senhaHash = await bcrypt.hash(senha, 12);

    // Criar cliente
    const clienteId = await clienteRepository.criar({
      nome,
      email,
      senha: senhaHash,
      telefone,
      cpf,
      endereco,
      tipo_usuario: 'cliente'
    });

    // Gerar token JWT
    const token = this.gerarToken({ id: clienteId, email, tipo_usuario: 'cliente' });

    return {
      token,
      usuario: {
        id: clienteId,
        nome,
        email,
        tipo_usuario: 'cliente'
      }
    };
  }

  // Login
  async login(email, senha) {
    // Buscar usuário
    const usuario = await clienteRepository.buscarPorEmail(email);
    if (!usuario) {
      throw new Error('Credenciais inválidas');
    }

    // Verificar senha
    const senhaValida = await bcrypt.compare(senha, usuario.senha);
    if (!senhaValida) {
      throw new Error('Credenciais inválidas');
    }

    // Gerar token JWT
    const token = this.gerarToken({
      id: usuario.id,
      email: usuario.email,
      tipo_usuario: usuario.tipo_usuario
    });

    return {
      token,
      usuario: {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        tipo_usuario: usuario.tipo_usuario
      }
    };
  }

  // Gerar token JWT
  gerarToken(payload) {
    return jwt.sign(payload, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN
    });
  }

  // Verificar token
  verificarToken(token) {
    try {
      return jwt.verify(token, process.env.JWT_SECRET);
    } catch (erro) {
      throw new Error('Token inválido');
    }
  }
}

module.exports = new AuthService();
