const rateLimit = require('express-rate-limit');

/** Anti brute-force sur /login (BNF-10) : 5 tentatives / 15 min / IP */
exports.loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Trop de tentatives, réessayez dans 15 minutes' },
});

/** Limiteur générique pour les endpoints sensibles (register, forgot-password) */
exports.sensitiveLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Trop de requêtes, réessayez plus tard' },
});

/** Limiteur dedie a la demo publique (couche supplementaire au-dessus du quota fingerprint+IP) */
exports.demoLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Trop de requetes, patientez un instant' },
});
