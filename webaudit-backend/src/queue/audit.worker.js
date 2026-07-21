#!/usr/bin/env node

require('dotenv').config();
const os = require('os');
const logger = require('../utils/logger');
const { pool } = require('../config/database');
const { closeBrowser, setupCleanup } = require('../audit-engine/utils/browser');
const { runAudit } = require('../audit-engine');
const AuditsModel = require('../modules/audits/audits.model');
const RecommendationService = require('../services/recommendation.service');
const notifTrigger = require('../services/notification-trigger.service');

const WORKER_ID = os.hostname() + ':' + process.pid;
const POLL_INTERVAL = 3000;
const ZOMBIE_TIMEOUT = 10 * 60 * 1000;
const ZOMBIE_CHECK_INTERVAL = 5 * 60 * 1000;

let isRunning = true;

async function cleanupZombies() {
  try {
    const result = await pool.query(
      "UPDATE audits SET status = 'pending', attempts = 0, locked_at = NULL, locked_by = NULL WHERE status = 'running' AND locked_at < DATE_SUB(NOW(), INTERVAL 10 MINUTE)"
    );
    if (result[0].changedRows > 0) {
      logger.info('Cleaned up ' + result[0].changedRows + ' zombie audits');
    }
  } catch (err) {
    logger.error('Zombie cleanup failed: ' + err.message);
  }
}

async function processAudit(audit) {
  const auditId = audit.id;
  const projectUrl = audit.url;

  logger.info('[' + WORKER_ID + '] Processing audit ' + auditId + '...');
  logger.info('[' + WORKER_ID + '] URL to audit: ' + projectUrl);

  try {
    if (!projectUrl) {
      throw new Error('No URL found for audit ' + auditId + ' (project ' + audit.project_id + ')');
    }

    await AuditsModel.updateProgress(auditId, 'running', 0, 'collect');
    logger.debug('[Audit ' + auditId + '] Status updated to RUNNING');

    const updateProgress = async function (progress, step, message) {
      logger.debug('[Audit ' + auditId + '] ' + message + ' (' + progress + '%)');
      await AuditsModel.updateProgress(auditId, 'running', progress, step);
    };

    logger.info('[Audit ' + auditId + '] Starting audit analysis...');
    const results = await runAudit(projectUrl, auditId, updateProgress);

    logger.info('[Audit ' + auditId + '] Analysis complete, saving results...');
    await AuditsModel.saveResults(auditId, results.globalScore, results.categoryScores, results.issues);

    try {
      await notifTrigger.notifyAuditCompleted(auditId, audit.user_id, audit.project_id, results.globalScore, projectUrl);
      await notifTrigger.notifySslExpiring(audit.user_id, projectUrl, results.issues);
    } catch (notifErr) {
      logger.error('[Audit ' + auditId + '] Notifications non generees: ' + notifErr.message);
    }

    try {
      await RecommendationService.generateForAudit(auditId, projectUrl, {
        screenshots: results.screenshots,
        contentText: results.contentText
      });
    } catch (recoErr) {
      logger.error('[Audit ' + auditId + '] Recommandations non generees: ' + recoErr.message);
    }

    logger.info('[Audit ' + auditId + '] Completed with score ' + results.globalScore);
  } catch (err) {
    logger.error('[Audit ' + auditId + '] Failed: ' + err.message);

    const auditRow = await pool.query('SELECT attempts FROM audits WHERE id = ?', [auditId]);
    const attempts = ((auditRow[0][0] && auditRow[0][0].attempts) || 0) + 1;

    if (attempts < 3) {
      await pool.query(
        'UPDATE audits SET status = "pending", attempts = ?, locked_at = NULL, locked_by = NULL WHERE id = ?',
        [attempts, auditId]
      );
      logger.warn('[Audit ' + auditId + '] Queued for retry (' + attempts + '/3)');
    } else {
      await AuditsModel.markFailed(auditId, err.message);
      logger.error('[Audit ' + auditId + '] Failed after 3 attempts: ' + err.message);
    }
  }
}

async function pollingLoop() {
  while (isRunning) {
    try {
      const audit = await AuditsModel.claimNext(WORKER_ID);

      if (audit) {
        await processAudit(audit);
      } else {
        logger.debug('[' + WORKER_ID + '] Waiting for pending audits...');
      }

      await new Promise(function (resolve) { setTimeout(resolve, POLL_INTERVAL); });
    } catch (err) {
      logger.error('Polling error: ' + err.message);
      await new Promise(function (resolve) { setTimeout(resolve, POLL_INTERVAL); });
    }
  }
}

async function start() {
  logger.info('Worker started [' + WORKER_ID + ']');
  setupCleanup();
  await cleanupZombies();
  setInterval(cleanupZombies, ZOMBIE_CHECK_INTERVAL);
  await pollingLoop();
}

process.on('SIGTERM', async function () {
  logger.info('SIGTERM received, shutting down gracefully...');
  isRunning = false;
  await new Promise(function (resolve) { setTimeout(resolve, 1000); });
  await closeBrowser();
  process.exit(0);
});

process.on('SIGINT', async function () {
  logger.info('SIGINT received, shutting down gracefully...');
  isRunning = false;
  await new Promise(function (resolve) { setTimeout(resolve, 1000); });
  await closeBrowser();
  process.exit(0);
});

process.on('uncaughtException', function (err) {
  logger.error('[' + WORKER_ID + '] uncaughtException (worker maintenu en vie) : ' + err.message);
});

process.on('unhandledRejection', function (reason) {
  var message = reason instanceof Error ? reason.message : String(reason);
  logger.error('[' + WORKER_ID + '] unhandledRejection (worker maintenu en vie) : ' + message);
});

start().catch(function (err) {
  logger.error('Worker fatal error: ' + err.message);
  process.exit(1);
});
