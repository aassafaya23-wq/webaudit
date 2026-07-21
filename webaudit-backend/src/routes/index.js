const router = require('express').Router();
const authMiddleware = require('../middlewares/auth.middleware');
const AuditsController = require('../modules/audits/audits.controller');
const expressValidator = require('express-validator');
const body = expressValidator.body;
const validate = require('../middlewares/validate.middleware');
const SchedulesController = require('../modules/schedules/schedules.controller');

router.use('/auth', require('../modules/auth/auth.routes'));
router.use('/projects', require('../modules/projects/projects.routes'));
router.use('/audits', require('../modules/audits/audits.routes'));

router.get('/projects/:projectId/history', authMiddleware, AuditsController.getProjectHistory);
router.get('/projects/:projectId/audits', authMiddleware, AuditsController.listProjectAudits);

router.get('/dashboard/stats', authMiddleware, AuditsController.getDashboardStats);

const scheduleCreateRules = [
  body('frequency').isIn(['daily', 'weekly', 'monthly']),
  body('hour').isInt({ min: 0, max: 23 }),
  body('dayOfWeek').optional({ values: 'null' }).isInt({ min: 0, max: 6 }),
  body('dayOfMonth').optional({ values: 'null' }).isInt({ min: 1, max: 31 }),
];
router.post('/projects/:projectId/schedules', authMiddleware, scheduleCreateRules, validate, SchedulesController.create);
router.get('/projects/:projectId/schedules', authMiddleware, SchedulesController.listForProject);
router.use('/schedules', require('../modules/schedules/schedules.routes'));

router.use('/notifications', require('../modules/notifications/notifications.routes'));

router.use('/admin', require('../modules/admin/admin.routes'));

router.use('/demo', require('../services/demo.routes'));
module.exports = router;
