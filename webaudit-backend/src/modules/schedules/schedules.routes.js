const router = require('express').Router();
const expressValidator = require('express-validator');
const body = expressValidator.body;
const param = expressValidator.param;
const controller = require('./schedules.controller');
const validate = require('../../middlewares/validate.middleware');
const auth = require('../../middlewares/auth.middleware');

router.use(auth);

const scheduleRules = [
  body('frequency').isIn(['daily', 'weekly', 'monthly']),
  body('hour').isInt({ min: 0, max: 23 }),
  body('dayOfWeek').optional({ values: 'null' }).isInt({ min: 0, max: 6 }),
  body('dayOfMonth').optional({ values: 'null' }).isInt({ min: 1, max: 31 }),
];

router.put('/:id', [param('id').isInt({ min: 1 })].concat(scheduleRules), validate, controller.update);
router.patch('/:id/toggle', [param('id').isInt({ min: 1 })], validate, controller.toggle);
router.delete('/:id', [param('id').isInt({ min: 1 })], validate, controller.remove);

module.exports = router;