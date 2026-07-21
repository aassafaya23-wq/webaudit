const scheduleService = require('./schedules.service');
const responseUtil = require('../../utils/response.util');
const ok = responseUtil.ok;

exports.create = async function (req, res, next) {
  try {
    const data = await scheduleService.create(req.params.projectId, req.user.id, req.body);
    return ok(res, data, 'Planification creee', 201);
  } catch (err) { next(err); }
};

exports.listForProject = async function (req, res, next) {
  try {
    return ok(res, await scheduleService.listForProject(req.params.projectId, req.user.id));
  } catch (err) { next(err); }
};

exports.update = async function (req, res, next) {
  try {
    const data = await scheduleService.update(req.params.id, req.user.id, req.body);
    return ok(res, data, 'Planification mise a jour');
  } catch (err) { next(err); }
};

exports.toggle = async function (req, res, next) {
  try {
    const data = await scheduleService.toggle(req.params.id, req.user.id);
    return ok(res, data, data.is_active ? 'Planification activee' : 'Planification desactivee');
  } catch (err) { next(err); }
};

exports.remove = async function (req, res, next) {
  try {
    await scheduleService.remove(req.params.id, req.user.id);
    return ok(res, null, 'Planification supprimee');
  } catch (err) { next(err); }
};