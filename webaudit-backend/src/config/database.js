const mysql = require('mysql2/promise');
const logger = require('../utils/logger');

// Colonnes dÃ©clarÃ©es en type JSON dans les migrations (voir db/migrations/*.sql)
const JSON_COLUMNS = new Set(['category_scores', 'raw_results', 'details']);

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 10),
  namedPlaceholders: false,
  dateStrings: false,
  // MySQL 8 renvoie nativement les colonnes JSON dÃ©jÃ  parsÃ©es en objet JS,
  // mais MariaDB les renvoie comme une chaÃ®ne de caractÃ¨res brute. Ce
  // typeCast uniformise le comportement entre les deux moteurs : les
  // colonnes JSON connues sont toujours renvoyÃ©es comme objet JS, jamais
  // comme string Ã  parser manuellement dans le reste du code.
  typeCast(field, next) {
    if (JSON_COLUMNS.has(field.name)) {
      const raw = field.string('utf8');
      if (raw === null) return null;
      try {
        return JSON.parse(raw);
      } catch {
        return raw; // JSON invalide : renvoyer tel quel plutÃ´t que planter
      }
    }
    return next();
  },
});

async function testConnection() {
  try {
    const conn = await pool.getConnection();
    await conn.ping();
    conn.release();
    logger.info('Connexion MySQL Ã©tablie');
  } catch (err) {
    logger.error(`Connexion MySQL impossible : ${err.message}`);
    process.exit(1);
  }
}

module.exports = { pool, testConnection };