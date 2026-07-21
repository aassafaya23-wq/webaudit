const { Cron } = require('croner');
const logger = require('../utils/logger');
const scheduleModel = require('../modules/schedules/schedules.model');
const AuditsModel = require('../modules/audits/audits.model');

async function runDueSchedules() {
  let due;
  try {
    due = await scheduleModel.findDue();
  } catch (err) {
    logger.error('[scheduler] Impossible de lire les planifications dues: ' + err.message);
    return;
  }

  for (const schedule of due) {
    try {
      const auditId = await AuditsModel.create(schedule.project_id, schedule.user_id, 'scheduled');
      logger.info('[scheduler] Audit ' + auditId + ' cree pour le projet ' + schedule.project_id);

      await scheduleModel.rescheduleAfterRun(
        schedule.id,
        schedule.frequency,
        schedule.hour,
        schedule.day_of_week,
        schedule.day_of_month
      );
    } catch (err) {
      logger.error('[scheduler] Echec planification ' + schedule.id + ': ' + err.message);
    }
  }
}

function startScheduler() {
  const job = new Cron('* * * * *', { protect: true, timezone: 'Europe/Paris' }, runDueSchedules);
  logger.info('[scheduler] Job de planification demarre (tick chaque minute)');
  return job;
}

module.exports = { startScheduler, runDueSchedules };
