require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { pool } = require('../config/database');

/**
 * Runner de migrations SQL maison :
 * - lit db/migrations/*.sql dans l'ordre alphabétique (fichiers numérotés)
 * - trace les fichiers appliqués dans la table _migrations
 * - relancer ne ré-applique rien (idempotent)
 * Rollback : écrire le DDL inverse à la main puis DELETE FROM _migrations WHERE name = ?
 */
(async () => {
  const conn = await pool.getConnection();
  try {
    await conn.query(`CREATE TABLE IF NOT EXISTS _migrations (
      name VARCHAR(255) PRIMARY KEY,
      applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB`);

    const dir = path.join(__dirname, 'migrations');
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
    const [rows] = await conn.query('SELECT name FROM _migrations');
    const applied = new Set(rows.map((r) => r.name));

    for (const file of files) {
      if (applied.has(file)) continue;
      const sql = fs.readFileSync(path.join(dir, file), 'utf8');
      console.log(`→ Application de ${file}`);
      for (const stmt of sql.split(/;\s*(?:\r?\n|$)/).filter((s) => s.trim())) {
        await conn.query(stmt);
      }
      await conn.execute('INSERT INTO _migrations (name) VALUES (?)', [file]);
    }
    console.log('✔ Migrations à jour');
  } catch (err) {
    console.error('✖ Migration échouée :', err.message);
    process.exitCode = 1;
  } finally {
    conn.release();
    await pool.end();
  }
})();
