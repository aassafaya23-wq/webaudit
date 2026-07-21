const { pool } = require('../../config/database');

exports.create = async function (data) {
  const result = await pool.execute('INSERT INTO notifications (user_id, type, title, body) VALUES (?, ?, ?, ?)', [data.userId, data.type, data.title, data.body || null]);
  return result[0].insertId;
};

exports.findByUser = async function (userId, limit, offset) {
  var safeLimit = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 50);
  var safeOffset = Math.max(parseInt(offset, 10) || 0, 0);
  var rows = await pool.execute('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT ' + safeLimit + ' OFFSET ' + safeOffset, [userId]);
  return rows[0];
};

exports.countUnread = async function (userId) {
  var rows = await pool.execute('SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0', [userId]);
  return rows[0][0].count;
};

exports.markAsRead = async function (id, userId) {
  var result = await pool.execute('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [id, userId]);
  return result[0].affectedRows > 0;
};

exports.markAllAsRead = async function (userId) {
  var result = await pool.execute('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0', [userId]);
  return result[0].affectedRows;
};
