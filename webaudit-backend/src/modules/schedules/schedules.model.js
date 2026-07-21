const { pool } = require('../../config/database');

function computeNextRun(frequency, hour, dayOfWeek, dayOfMonth, from) {
  if (!from) from = new Date();
  const next = new Date(from);
  next.setSeconds(0, 0);
  next.setHours(hour, 0, 0, 0);

  if (frequency === 'daily') {
    if (next <= from) next.setDate(next.getDate() + 1);
    return next;
  }

  if (frequency === 'weekly') {
    const targetDay = dayOfWeek == null ? 1 : dayOfWeek;
    let diff = (targetDay - next.getDay() + 7) % 7;
    next.setDate(next.getDate() + diff);
    if (next <= from) next.setDate(next.getDate() + 7);
    return next;
  }

  if (frequency === 'monthly') {
    const targetDate = Math.min(dayOfMonth == null ? 1 : dayOfMonth, 28);
    next.setDate(targetDate);
    if (next <= from) {
      next.setMonth(next.getMonth() + 1);
      next.setDate(targetDate);
    }
    return next;
  }

  throw new Error('Frequence invalide: ' + frequency);
}

exports.computeNextRun = computeNextRun;

exports.create = async function (data) {
  const nextRunAt = computeNextRun(data.frequency, data.hour, data.dayOfWeek, data.dayOfMonth);
  const result = await pool.execute(
    'INSERT INTO schedules (project_id, frequency, hour, day_of_week, day_of_month, is_active, next_run_at) VALUES (?, ?, ?, ?, ?, 1, ?)',
    [data.projectId, data.frequency, data.hour, data.dayOfWeek == null ? null : data.dayOfWeek, data.dayOfMonth == null ? null : data.dayOfMonth, nextRunAt]
  );
  return result[0].insertId;
};

exports.findByProject = async function (projectId) {
  const rows = await pool.execute('SELECT * FROM schedules WHERE project_id = ? ORDER BY created_at DESC', [projectId]);
  return rows[0];
};

exports.findByIdForUser = async function (id, userId) {
  const rows = await pool.execute(
    'SELECT s.* FROM schedules s JOIN projects p ON p.id = s.project_id WHERE s.id = ? AND p.user_id = ? LIMIT 1',
    [id, userId]
  );
  return rows[0][0] || null;
};

exports.setActive = async function (id, isActive) {
  const result = await pool.execute('UPDATE schedules SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, id]);
  return result[0].affectedRows > 0;
};

exports.remove = async function (id) {
  const result = await pool.execute('DELETE FROM schedules WHERE id = ?', [id]);
  return result[0].affectedRows > 0;
};

exports.update = async function (id, data) {
  const nextRunAt = computeNextRun(data.frequency, data.hour, data.dayOfWeek, data.dayOfMonth);
  const result = await pool.execute(
    'UPDATE schedules SET frequency = ?, hour = ?, day_of_week = ?, day_of_month = ?, next_run_at = ? WHERE id = ?',
    [data.frequency, data.hour, data.dayOfWeek == null ? null : data.dayOfWeek, data.dayOfMonth == null ? null : data.dayOfMonth, nextRunAt, id]
  );
  return result[0].affectedRows > 0;
};

exports.findDue = async function () {
  const rows = await pool.execute(
    'SELECT s.*, p.url, p.user_id FROM schedules s JOIN projects p ON p.id = s.project_id WHERE s.is_active = 1 AND s.next_run_at <= NOW()'
  );
  return rows[0];
};

exports.rescheduleAfterRun = async function (id, frequency, hour, dayOfWeek, dayOfMonth) {
  const nextRunAt = computeNextRun(frequency, hour, dayOfWeek, dayOfMonth, new Date());
  await pool.execute('UPDATE schedules SET next_run_at = ? WHERE id = ?', [nextRunAt, id]);
};