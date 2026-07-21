const jwt = require('jsonwebtoken');

exports.signAccess = (user) =>
  jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_ACCESS_SECRET, {
    expiresIn: process.env.JWT_ACCESS_EXPIRES || '15m',
  });

exports.signRefresh = (user) =>
  jwt.sign({ sub: user.id, type: 'refresh' }, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRES || '7d',
  });

exports.verifyAccess = (token) => jwt.verify(token, process.env.JWT_ACCESS_SECRET);
exports.verifyRefresh = (token) => jwt.verify(token, process.env.JWT_REFRESH_SECRET);
