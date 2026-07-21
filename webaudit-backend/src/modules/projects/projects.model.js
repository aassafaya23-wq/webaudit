const { pool } = require('../../config/database');

exports.create = async ({ userId, name, url, description }) => {
  const [result] = await pool.execute(
    'INSERT INTO projects (user_id, name, url, description) VALUES (?, ?, ?, ?)',
    [userId, name, url, description || null]
  );
  return result.insertId;
};

exports.findById = async (id, userId) => {
  const [rows] = await pool.execute(
    'SELECT * FROM projects WHERE id = ? AND user_id = ? LIMIT 1',
    [id, userId]
  );
  return rows[0] || null;
};

/** Étape 9 — Projet créé sans compte (audit anonyme depuis la landing page) */
exports.createAnonymous = async ({ name, url, clientIp }) => {
  const [result] = await pool.execute(
    'INSERT INTO projects (user_id, name, url, client_ip) VALUES (NULL, ?, ?, ?)',
    [name, url, clientIp || null]
  );
  return result.insertId;
};

/** Lecture publique d'un projet anonyme (pas de user_id) */
exports.findAnonymousById = async (id) => {
  const [rows] = await pool.execute(
    'SELECT * FROM projects WHERE id = ? AND user_id IS NULL LIMIT 1',
    [id]
  );
  return rows[0] || null;
};

/**
 * BF-02 — Liste paginée avec dernier score et date du dernier audit.
 * LIMIT/OFFSET castés en entiers puis interpolés (mysql2 ne les accepte pas en placeholders
 * selon la config) — jamais de saisie utilisateur brute.
 */
exports.listByUser = async (userId, { page = 1, limit = 10, search = '' }) => {
  const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 50);
  const safePage = Math.max(parseInt(page, 10) || 1, 1);
  const offset = (safePage - 1) * safeLimit;

  const like = `%${search}%`;
  const [rows] = await pool.execute(
    `SELECT p.id, p.name, p.url, p.description, p.created_at,
            la.global_score AS last_score,
            la.created_at   AS last_audit_at
     FROM projects p
     LEFT JOIN audits la ON la.id = (
       SELECT a.id FROM audits a
       WHERE a.project_id = p.id AND a.status = 'completed'
       ORDER BY a.created_at DESC LIMIT 1
     )
     WHERE p.user_id = ? AND (p.name LIKE ? OR p.url LIKE ?)
     ORDER BY p.created_at DESC
     LIMIT ${safeLimit} OFFSET ${offset}`,
    [userId, like, like]
  );

  const [[{ total }]] = await pool.execute(
    'SELECT COUNT(*) AS total FROM projects WHERE user_id = ? AND (name LIKE ? OR url LIKE ?)',
    [userId, like, like]
  );

  return { items: rows, total, page: safePage, limit: safeLimit, pages: Math.ceil(total / safeLimit) };
};

exports.update = async (id, userId, { name, url, description }) => {
  const [result] = await pool.execute(
    'UPDATE projects SET name = ?, url = ?, description = ? WHERE id = ? AND user_id = ?',
    [name, url, description || null, id, userId]
  );
  return result.affectedRows > 0;
};

exports.remove = async (id, userId) => {
  // ON DELETE CASCADE : audits, issues, recommendations, schedules liés disparaissent
  const [result] = await pool.execute(
    'DELETE FROM projects WHERE id = ? AND user_id = ?',
    [id, userId]
  );
  return result.affectedRows > 0;
};
