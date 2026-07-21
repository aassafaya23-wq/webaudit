#!/usr/bin/env node
require('dotenv').config();
const { pool } = require('../src/config/database');
const logger = require('../src/utils/logger');

const RETENTION_DAYS = 30;
const isDryRun = process.argv.includes('--dry-run');

async function purgeFingerprints() {
  logger.info(`[purge-rgpd] Demarrage (retention=${RETENTION_DAYS}j, dry-run=${isDryRun})`);

  const [usersToAnonymize] = await pool.execute(
    `SELECT COUNT(*) AS count FROM users
     WHERE signup_fp IS NOT NULL AND created_at < DATE_SUB(NOW(), INTERVAL ? DAY)`,
    [RETENTION_DAYS]
  );
  const [auditsToAnonymize] = await pool.execute(
    `SELECT COUNT(*) AS count FROM audits
     WHERE client_fp IS NOT NULL AND created_at < DATE_SUB(NOW(), INTERVAL ? DAY)`,
    [RETENTION_DAYS]
  );

  logger.info(`[purge-rgpd] users.signup_fp a anonymiser : ${usersToAnonymize[0].count}`);
  logger.info(`[purge-rgpd] audits.client_fp a anonymiser : ${auditsToAnonymize[0].count}`);

  if (isDryRun) {
    logger.info('[purge-rgpd] --dry-run : aucune modification effectuee.');
    return;
  }

  const [usersResult] = await pool.execute(
    `UPDATE users SET signup_fp = NULL, signup_ip = NULL
     WHERE signup_fp IS NOT NULL AND created_at < DATE_SUB(NOW(), INTERVAL ? DAY)`,
    [RETENTION_DAYS]
  );
  const [auditsResult] = await pool.execute(
    `UPDATE audits SET client_fp = NULL, client_ip = NULL
     WHERE client_fp IS NOT NULL AND created_at < DATE_SUB(NOW(), INTERVAL ? DAY)`,
    [RETENTION_DAYS]
  );

  logger.info(`[purge-rgpd] ${usersResult.affectedRows} utilisateur(s) anonymise(s)`);
  logger.info(`[purge-rgpd] ${auditsResult.affectedRows} audit(s) anonymise(s)`);
  logger.info('[purge-rgpd] Termine.');
}

purgeFingerprints()
  .then(() => process.exit(0))
  .catch((err) => {
    logger.error(`[purge-rgpd] Echec : ${err.message}`);
    process.exit(1);
  });