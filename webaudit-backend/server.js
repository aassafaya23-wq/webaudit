require('dotenv').config();
const app = require('./src/app');
const { testConnection } = require('./src/config/database');
const { startScheduler } = require('./src/jobs/scheduler.job');
const logger = require('./src/utils/logger');

const PORT = process.env.PORT || 3000;

(async () => {
  await testConnection(); // loguée par Winston, arrête le process si échec
  app.listen(PORT, () => logger.info(`WebAudit API démarrée sur le port ${PORT}`));
  startScheduler(); // Étape 8 — planifications d'audits récurrents (tick chaque minute)
})();
