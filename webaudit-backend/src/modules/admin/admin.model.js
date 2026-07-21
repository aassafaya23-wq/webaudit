const { pool } = require('../../config/database');

exports.getGlobalStats = async () => {
  const [[userStats]] = await pool.execute(
    "SELECT COUNT(*) AS total, SUM(is_active = 1) AS active FROM users"
  );
  const [[auditStatsToday]] = await pool.execute(
    `SELECT COUNT(*) AS total,
            SUM(status = 'completed') AS completed,
            SUM(status = 'failed') AS failed
     FROM audits WHERE created_at >= CURDATE()`
  );
  const [[projectCount]] = await pool.execute('SELECT COUNT(*) AS total FROM projects');
  const [[queueStats]] = await pool.execute(
    `SELECT SUM(status = 'pending') AS pending,
            SUM(status = 'running') AS running,
            SUM(status = 'failed') AS failed
     FROM audits`
  );

  const totalToday = Number(auditStatsToday.total) || 0;
  const failedToday = Number(auditStatsToday.failed) || 0;

  return {
    users: { total: Number(userStats.total) || 0, active: Number(userStats.active) || 0 },
    projects: { total: Number(projectCount.total) || 0 },
    auditsToday: {
      total: totalToday,
      completed: Number(auditStatsToday.completed) || 0,
      failed: failedToday,
      failureRate: totalToday > 0 ? Math.round((failedToday / totalToday) * 100) : 0,
    },
    queue: {
      pending: Number(queueStats.pending) || 0,
      running: Number(queueStats.running) || 0,
      failed: Number(queueStats.failed) || 0,
    },
  };
};

exports.listUsers = async ({ page = 1, limit = 20, search = '' }) => {
  const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);
  const safePage = Math.max(parseInt(page, 10) || 1, 1);
  const offset = (safePage - 1) * safeLimit;
  const like = `%${search}%`;

  const [rows] = await pool.execute(
    `SELECT id, name, email, role, is_verified, is_active, created_at
     FROM users
     WHERE name LIKE ? OR email LIKE ?
     ORDER BY created_at DESC
     LIMIT ${safeLimit} OFFSET ${offset}`,
    [like, like]
  );

  const [[{ total }]] = await pool.execute(
    'SELECT COUNT(*) AS total FROM users WHERE name LIKE ? OR email LIKE ?',
    [like, like]
  );

  return { items: rows, total, page: safePage, limit: safeLimit, pages: Math.ceil(total / safeLimit) };
};

exports.setUserActive = async (userId, isActive) => {
  const [result] = await pool.execute('UPDATE users SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, userId]);
  return result.affectedRows > 0;
};

exports.removeUser = async (userId) => {
  const [result] = await pool.execute('DELETE FROM users WHERE id = ?', [userId]);
  return result.affectedRows > 0;
};

exports.findUserById = async (userId) => {
  const [rows] = await pool.execute('SELECT id, name, email, role FROM users WHERE id = ? LIMIT 1', [userId]);
  return rows[0] || null;
};

exports.getUserActiveStatus = async (userId) => {
  const [rows] = await pool.execute('SELECT is_active FROM users WHERE id = ? LIMIT 1', [userId]);
  return rows.length ? !!rows[0].is_active : null;
};

exports.listQueue = async (status) => {
  const validStatuses = ['pending', 'running', 'completed', 'failed'];
  const where = validStatuses.includes(status) ? 'WHERE a.status = ?' : '';
  const params = validStatuses.includes(status) ? [status] : [];

  const [rows] = await pool.execute(
    `SELECT a.id, a.status, a.progress, a.attempts, a.locked_by, a.locked_at,
            a.error_message, a.created_at, a.trigger_type,
            p.name AS project_name, p.url AS project_url
     FROM audits a
     JOIN projects p ON p.id = a.project_id
     ${where}
     ORDER BY a.created_at DESC
     LIMIT 100`,
    params
  );
  return rows;
};

exports.retryAudit = async (auditId) => {
  const [result] = await pool.execute(
    `UPDATE audits SET status = 'pending', attempts = 0, locked_at = NULL, locked_by = NULL, error_message = NULL
     WHERE id = ? AND status = 'failed'`,
    [auditId]
  );
  return result.affectedRows > 0;
};
