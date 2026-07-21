const router = require('express').Router();
const { body, param, query } = require('express-validator');
const controller = require('./projects.controller');
const validate = require('../../middlewares/validate.middleware');
const auth = require('../../middlewares/auth.middleware');

router.use(auth); // toutes les routes projets sont protégées

const projectRules = [
  body('name').trim().isLength({ min: 2, max: 150 }).withMessage('Nom invalide (2–150 caractères)'),
  body('url').trim().isURL({ protocols: ['http', 'https'], require_protocol: true }).withMessage('URL invalide'),
  body('description').optional({ values: 'falsy' }).trim().isLength({ max: 2000 }),
];

router.get('/', [
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 50 }),
  query('search').optional().trim().isLength({ max: 100 }),
], validate, controller.list);

router.post('/', projectRules, validate, controller.create);
router.get('/:id', [param('id').isInt({ min: 1 })], validate, controller.getOne);
router.put('/:id', [param('id').isInt({ min: 1 }), ...projectRules], validate, controller.update);
router.delete('/:id', [param('id').isInt({ min: 1 })], validate, controller.remove);

module.exports = router;
