const logger = require('../utils/logger');

/* eslint-disable no-unused-vars */
module.exports = (err, req, res, next) => {
  // Détails techniques uniquement dans Winston, message clair côté client
  logger.error(err.stack || err.message);
  const status = err.status || 500;
  const message = err.expose ? err.message : 'Une erreur interne est survenue';
  res.status(status).json({ success: false, message });
};
