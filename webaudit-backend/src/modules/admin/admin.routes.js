const router = require('express').Router();
const expressValidator = require('express-validator');
const param = expressValidator.param;
const query = expressValidator.query;
const controller = require('./admin.controller');
const validate = require('../../middlewares/validate.middleware');
const auth = require('../../middlewares/auth.middleware');
const role = require('../../middlewares/role.middleware');

router.use(auth, role('admin'));

router.get('/stats', controller.getStats);

router.get('/users', [query('page').optional().isInt({ min: 1 }), query('limit').optional().isInt({ min: 1, max: 100 }), query('search').optional().trim().isLength({ max: 100 })], validate, controller.listUsers);
router.patch('/users/:id/toggle-active', [param('id').isInt({ min: 1 })], validate, controller.toggleUserActive);
router.delete('/users/:id', [param('id').isInt({ min: 1 })], validate, controller.removeUser);

router.get('/queue', [query('status').optional().isIn(['pending', 'running', 'completed', 'failed'])], validate, controller.listQueue);
router.post('/queue/:id/retry', [param('id').isInt({ min: 1 })], validate, controller.retryAudit);

module.exports = router;
