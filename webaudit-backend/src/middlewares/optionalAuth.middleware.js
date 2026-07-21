const { verifyAccess } = require('../utils/jwt.util');

/**
 * Comme auth.middleware, mais n'exige pas de token.
 * Utilisé pour les routes accessibles aussi bien en anonyme qu'en connecté
 * (ex : lancer/consulter un audit public).
 */
module.exports = (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    req.user = null;
    return next();
  }

  try {
    const payload = verifyAccess(token);
    req.user = { id: payload.sub, role: payload.role };
  } catch {
    req.user = null;
  }
  return next();
};
