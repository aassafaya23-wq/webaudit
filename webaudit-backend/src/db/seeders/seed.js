require('dotenv').config();
const bcrypt = require('bcrypt');
const { pool } = require('../../config/database');

(async () => {
  const hash = await bcrypt.hash('Password123!', 12);
  const users = [
    ['Admin', 'admin@webaudit.local', hash, 'admin'],
    ['Utilisateur Test', 'user@webaudit.local', hash, 'user'],
  ];
  for (const [name, email, password_hash, role] of users) {
    await pool.execute(
      `INSERT INTO users (name, email, password_hash, role, is_verified)
       VALUES (?, ?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE email = email`,
      [name, email, password_hash, role]
    );
  }
  console.log('✔ Seeders appliqués (admin@webaudit.local / user@webaudit.local — Password123!)');
  await pool.end();
})();
