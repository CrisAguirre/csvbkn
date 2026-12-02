const jwt = require('jsonwebtoken');
const SECRET_KEY = process.env.JWT_SECRET;

const authMiddleware = (req, res, next) => {
  const token = req.cookies?.token || (req.headers.authorization && req.headers.authorization.split(' ')[1]);

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Acceso denegado. Token no proporcionado.'
    });
  }

  try {
    const decoded = jwt.verify(token, SECRET_KEY);
    req.user = decoded; // { id, email, role }
    next();
  } catch {
    return res.status(401).json({
      success: false,
      message: 'Token inválido o expirado.'
    });
  }
};

/**
 * Todos los usuarios autenticados tienen los mismos permisos del administrador.
 * Se conserva el middleware (lo usan muchas rutas) pero ya no filtra por rol:
 * la autenticación sigue siendo obligatoria vía authMiddleware.
 */
const requireAdmin = (_req, _res, next) => next();

module.exports = { authMiddleware, requireAdmin };
