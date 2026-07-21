const router = require('express').Router();
const expressValidator = require('express-validator');
const param = expressValidator.param;
const controller = require('./notifications.controller');
const validate = require('../../middlewares/validate.middleware');
const auth = require('../../middlewares/auth.middleware');

router.use(auth);

router.get('/', controller.list);
router.get('/unread-count', controller.unreadCount);
router.patch('/read-all', controller.markAllAsRead);
router.patch('/:id/read', [param('id').isInt({ min: 1 })], validate, controller.markAsRead);

module.exports = router;
