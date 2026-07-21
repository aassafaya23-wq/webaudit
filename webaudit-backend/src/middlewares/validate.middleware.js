const { validationResult } = require('express-validator');
const { fail } = require('../utils/response.util');

module.exports = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return fail(res, 'Données invalides', 400, errors.array().map((e) => ({
      field: e.path,
      message: e.msg,
    })));
  }
  return next();
};
