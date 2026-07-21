const { pool } = require('../../config/database');

/**
 * "Modèle" = module de requêtes SQL préparées sur la table users.
 * 100 % prepared statements (pool.execute + ?), aucune concaténation.
 */

exports.create = async ({ name, email, passwordHash, signupFp, signupIp }) => {
  const [result] = await pool.execute(
    `INSERT INTO users (name, email, password_hash, is_verified, signup_fp, signup_ip)
     VALUES (?, ?, ?, 1, ?, ?)`,
    [name, email, passwordHash, signupFp || null, signupIp || null]
  );
  return result.insertId;
};

exports.findByEmail = async (email) => {
  const [rows] = await pool.execute('SELECT * FROM users WHERE email = ? LIMIT 1', [email]);
  return rows[0] || null;
};

exports.findById = async (id) => {
  const [rows] = await pool.execute(
    'SELECT id, name, email, role, is_verified, is_active, created_at FROM users WHERE id = ? LIMIT 1',
    [id]
  );
  return rows[0] || null;
};

exports.findByVerificationToken = async (tokenHash) => {
  const [rows] = await pool.execute(
    'SELECT * FROM users WHERE verification_token_hash = ? LIMIT 1',
    [tokenHash]
  );
  return rows[0] || null;
};

exports.markVerified = (id) =>
  pool.execute('UPDATE users SET is_verified = 1, verification_token_hash = NULL WHERE id = ?', [id]);

exports.setResetToken = (id, tokenHash, expiresAt) =>
  pool.execute(
    'UPDATE users SET reset_token_hash = ?, reset_token_expires_at = ? WHERE id = ?',
    [tokenHash, expiresAt, id]
  );

exports.findByValidResetToken = async (tokenHash) => {
  const [rows] = await pool.execute(
    'SELECT * FROM users WHERE reset_token_hash = ? AND reset_token_expires_at > NOW() LIMIT 1',
    [tokenHash]
  );
  return rows[0] || null;
};

exports.updatePassword = (id, passwordHash) =>
  pool.execute(
    `UPDATE users SET password_hash = ?, reset_token_hash = NULL,
     reset_token_expires_at = NULL, refresh_token_hash = NULL WHERE id = ?`,
    [passwordHash, id]
  );

exports.setRefreshTokenHash = (id, hash) =>
  pool.execute('UPDATE users SET refresh_token_hash = ? WHERE id = ?', [hash, id]);
