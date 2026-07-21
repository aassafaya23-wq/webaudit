const demoService = require('./demo.service');
const { ok } = require('../utils/response.util');

exports.runDemoAudit = async (req, res, next) => {
  try {
    const result = await demoService.runDemoAudit(req.body.url, {
      rawFingerprint: req.body.fingerprint,
      clientIp: req.ip,
    });
    return ok(res, result, 'Audit demo termine');
  } catch (err) {
    next(err);
  }
};
