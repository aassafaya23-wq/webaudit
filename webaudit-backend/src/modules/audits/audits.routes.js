/**
 * Audits Routes — Étape 4 (+ Étape 5 : history & dashboard dans routes/index.js)
 */

const router = require('express').Router();
const authMiddleware = require('../../middlewares/auth.middleware');
const optionalAuthMiddleware = require('../../middlewares/optionalAuth.middleware');
const quotaMiddleware = require('../../middlewares/quota.middleware');
const AuditsController = require('./audits.controller');

// POST /api/v1/audits/public — Étape 9 : lancer un audit avec ou sans compte
router.post('/public', optionalAuthMiddleware, AuditsController.createPublicAudit);

// Lecture accessible en public (audits anonymes) ou connecté (audits du compte)
router.get('/compare', optionalAuthMiddleware, AuditsController.compareAudits);
router.get('/:id', optionalAuthMiddleware, AuditsController.getAudit);
router.get('/:id/status', optionalAuthMiddleware, AuditsController.getAuditStatus);
router.get('/:id/issues', optionalAuthMiddleware, AuditsController.getAuditIssues);
router.get('/:id/recommendations', optionalAuthMiddleware, AuditsController.getRecommendations);
router.get('/:id/pdf', optionalAuthMiddleware, AuditsController.exportPdf);
// Le reste nécessite un compte
router.post('/', authMiddleware, quotaMiddleware, AuditsController.createAudit);
router.delete('/:id', authMiddleware, AuditsController.removeAudit);

module.exports = router;