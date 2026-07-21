const notificationModel = require('./notifications.model');
const responseUtil = require('../../utils/response.util');
const ok = responseUtil.ok;
const fail = responseUtil.fail;

exports.list = async function (req, res, next) {
  try {
    var page = parseInt(req.query.page, 10) || 1;
    var limit = parseInt(req.query.limit, 10) || 20;
    var offset = (page - 1) * limit;
    var items = await notificationModel.findByUser(req.user.id, limit, offset);
    var unreadCount = await notificationModel.countUnread(req.user.id);
    return ok(res, { items: items, unreadCount: unreadCount });
  } catch (err) { next(err); }
};

exports.unreadCount = async function (req, res, next) {
  try {
    return ok(res, { count: await notificationModel.countUnread(req.user.id) });
  } catch (err) { next(err); }
};

exports.markAsRead = async function (req, res, next) {
  try {
    var updated = await notificationModel.markAsRead(req.params.id, req.user.id);
    if (!updated) return fail(res, 'Notification introuvable', 404);
    return ok(res, null, 'Notification marquee comme lue');
  } catch (err) { next(err); }
};

exports.markAllAsRead = async function (req, res, next) {
  try {
    var count = await notificationModel.markAllAsRead(req.user.id);
    return ok(res, { updated: count }, 'Toutes les notifications ont ete marquees comme lues');
  } catch (err) { next(err); }
};
