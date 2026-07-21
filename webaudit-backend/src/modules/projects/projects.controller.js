const projectService = require('./projects.service');
const { ok } = require('../../utils/response.util');

exports.create = async (req, res, next) => {
  try {
    return ok(res, await projectService.create(req.user.id, req.body), 'Projet créé', 201);
  } catch (err) { next(err); }
};

exports.list = async (req, res, next) => {
  try {
    return ok(res, await projectService.list(req.user.id, req.query));
  } catch (err) { next(err); }
};

exports.getOne = async (req, res, next) => {
  try {
    return ok(res, await projectService.getOne(req.params.id, req.user.id));
  } catch (err) { next(err); }
};

exports.update = async (req, res, next) => {
  try {
    return ok(res, await projectService.update(req.params.id, req.user.id, req.body), 'Projet mis à jour');
  } catch (err) { next(err); }
};

exports.remove = async (req, res, next) => {
  try {
    await projectService.remove(req.params.id, req.user.id);
    return ok(res, null, 'Projet supprimé');
  } catch (err) { next(err); }
};
