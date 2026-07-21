const { fail } = require('../utils/response.util');

/** Préparé pour l'admin (étape 8) : role.middleware('admin') */
module.exports = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return fail(res, 'Accès refusé', 403);
  }
  return next();
};
