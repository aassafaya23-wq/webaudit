const { verifyAccess } = require('../utils/jwt.util');
const { fail } = require('../utils/response.util');

module.exports = (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return fail(res, 'Authentification requise', 401);
  try {
    const payload = verifyAccess(token);
    req.user = { id: payload.sub, role: payload.role };
    return next();
  } catch {
    return fail(res, 'Session expirée ou invalide', 401);
  }
};
