const adminModel = require('./admin.model');
const responseUtil = require('../../utils/response.util');
const ok = responseUtil.ok;
const fail = responseUtil.fail;

exports.getStats = async function (req, res, next) {
  try {
    return ok(res, await adminModel.getGlobalStats());
  } catch (err) { next(err); }
};

exports.listUsers = async function (req, res, next) {
  try {
    return ok(res, await adminModel.listUsers(req.query));
  } catch (err) { next(err); }
};

exports.toggleUserActive = async function (req, res, next) {
  try {
    const targetId = Number(req.params.id);
    if (targetId === req.user.id) {
      return fail(res, 'Vous ne pouvez pas desactiver votre propre compte', 400);
    }
    const currentlyActive = await adminModel.getUserActiveStatus(targetId);
    if (currentlyActive === null) return fail(res, 'Utilisateur introuvable', 404);

    await adminModel.setUserActive(targetId, !currentlyActive);
    return ok(res, { id: targetId, is_active: !currentlyActive }, !currentlyActive ? 'Compte active' : 'Compte desactive');
  } catch (err) { next(err); }
};

exports.removeUser = async function (req, res, next) {
  try {
    const targetId = Number(req.params.id);
    if (targetId === req.user.id) {
      return fail(res, 'Vous ne pouvez pas supprimer votre propre compte', 400);
    }
    const removed = await adminModel.removeUser(targetId);
    if (!removed) return fail(res, 'Utilisateur introuvable', 404);
    return ok(res, null, 'Utilisateur supprime');
  } catch (err) { next(err); }
};

exports.listQueue = async function (req, res, next) {
  try {
    return ok(res, await adminModel.listQueue(req.query.status));
  } catch (err) { next(err); }
};

exports.retryAudit = async function (req, res, next) {
  try {
    const retried = await adminModel.retryAudit(req.params.id);
    if (!retried) return fail(res, 'Cet audit n a pas le statut echec ou est introuvable', 400);
    return ok(res, null, 'Audit relance');
  } catch (err) { next(err); }
};
