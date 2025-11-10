const jwt = require('jsonwebtoken');

const authMiddleware = (req, res, next) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');

  if (!token) {
    return res.status(401).json({ erro: 'Sem token, autorização negada' });
  }

  try {
    const decodificado = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decodificado;
    next();
  } catch (erro) {
    res.status(401).json({ erro: 'Token inválido' });
  }
};

const adminMiddleware = (req, res, next) => {
  if (req.user && req.user.tipo_usuario === 'admin') {
    next();
  } else {
    res.status(403).json({ erro: 'Acesso negado. Função de administrador necessária.' });
  }
};

module.exports = { authMiddleware, adminMiddleware };