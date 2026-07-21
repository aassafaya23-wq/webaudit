const router = require('express').Router();
const expressValidator = require('express-validator');
const body = expressValidator.body;
const controller = require('./demo.controller');
const validate = require('../middlewares/validate.middleware');
const rateLimitMiddleware = require('../middlewares/rateLimit.middleware');
const demoLimiter = rateLimitMiddleware.demoLimiter;

router.post(
  '/audit',
  demoLimiter,
  [
    body('url').trim().isURL({ protocols: ['http', 'https'], require_protocol: true }).withMessage('URL invalide'),
    body('fingerprint').optional({ values: 'falsy' }).isString().isLength({ max: 500 }),
  ],
  validate,
  controller.runDemoAudit
);

module.exports = router;
