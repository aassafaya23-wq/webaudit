const notificationModel = require('../modules/notifications/notifications.model');
const pool = require('../config/database').pool;
const logger = require('../utils/logger');

const SCORE_DROP_THRESHOLD = 15;

async function notifyAuditCompleted(auditId, userId, projectId, globalScore, projectUrl) {
  if (!userId) return;

  try {
    await notificationModel.create({
      userId: userId,
      type: 'audit_done',
      title: 'Audit termine - ' + projectUrl,
      body: 'Score global : ' + globalScore + '/100'
    });
  } catch (err) {
    logger.error('[notifications] Echec notification audit_done (audit ' + auditId + '): ' + err.message);
  }

  try {
    var rows = await pool.execute(
      'SELECT global_score FROM audits WHERE project_id = ? AND status = "completed" AND id != ? ORDER BY created_at DESC LIMIT 1',
      [projectId, auditId]
    );
    var previousScore = rows[0][0] ? rows[0][0].global_score : null;

    if (typeof previousScore === 'number') {
      var drop = previousScore - globalScore;
      if (drop >= SCORE_DROP_THRESHOLD) {
        await notificationModel.create({
          userId: userId,
          type: 'score_drop',
          title: 'Chute de score - ' + projectUrl,
          body: 'Le score est passe de ' + previousScore + ' a ' + globalScore + ' (-' + drop + ' points).'
        });
      }
    }
  } catch (err) {
    logger.error('[notifications] Echec detection chute de score (audit ' + auditId + '): ' + err.message);
  }
}

async function notifySslExpiring(userId, projectUrl, issues) {
  if (!userId) return;

  var sslIssue = null;
  for (var i = 0; i < (issues || []).length; i++) {
    if (issues[i].code === 'SEC_CERT_EXPIRING') { sslIssue = issues[i]; break; }
  }
  if (!sslIssue) return;

  try {
    await notificationModel.create({
      userId: userId,
      type: 'ssl_expiring',
      title: 'Certificat SSL bientot expire - ' + projectUrl,
      body: sslIssue.title || 'Le certificat SSL de ce site expire bientot.'
    });
  } catch (err) {
    logger.error('[notifications] Echec notification ssl_expiring: ' + err.message);
  }
}

module.exports = { notifyAuditCompleted: notifyAuditCompleted, notifySslExpiring: notifySslExpiring };
