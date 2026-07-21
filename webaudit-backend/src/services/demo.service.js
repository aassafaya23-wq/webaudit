const crypto = require('crypto');
const { pool } = require('../config/database');
const projectModel = require('../modules/projects/projects.model');
const { validateUrl: validateUrlSSRF } = require('../audit-engine/utils/url-validator');
const logger = require('../utils/logger');

const httpError = (message, status) => Object.assign(new Error(message), { status, expose: true });

function hashFingerprint(rawFp) {
  return crypto.createHash('sha256').update(String(rawFp)).digest('hex');
}

async function countTodayByFp(fpHash) {
  const [rows] = await pool.execute(
    "SELECT COUNT(*) AS count FROM audits WHERE client_fp = ? AND trigger_type = 'demo' AND created_at >= CURDATE()",
    [fpHash]
  );
  return rows[0].count;
}

async function countTodayByIp(clientIp) {
  const [rows] = await pool.execute(
    "SELECT COUNT(*) AS count FROM audits WHERE client_ip = ? AND trigger_type = 'demo' AND created_at >= CURDATE()",
    [clientIp]
  );
  return rows[0].count;
}

async function checkDemoQuota(fpHash, clientIp) {
  if (process.env.QUOTA_ENABLED !== 'true') return;

  const fpLimit = Number(process.env.QUOTA_FP_DAILY || 3);
  const ipLimit = Number(process.env.QUOTA_IP_DAILY || 10);

  if (fpHash) {
    const fpCount = await countTodayByFp(fpHash);
    if (fpCount >= fpLimit) {
      throw httpError('Limite quotidienne atteinte, revenez demain ou creez un compte', 429);
    }
  } else {
    const ipCount = await countTodayByIp(clientIp);
    if (ipCount >= fpLimit) {
      throw httpError('Limite quotidienne atteinte, revenez demain ou creez un compte', 429);
    }
    return;
  }

  const ipCount = await countTodayByIp(clientIp);
  if (ipCount >= ipLimit) {
    throw httpError('Limite quotidienne atteinte, revenez demain ou creez un compte', 429);
  }
}

async function recordDemoAudit(url, fpHash, clientIp) {
  const projectId = await projectModel.createAnonymous({ name: url, url, clientIp });
  await pool.execute(
    "INSERT INTO audits (project_id, user_id, trigger_type, status, progress, client_fp, client_ip, global_score, created_at, finished_at) VALUES (?, NULL, 'demo', 'completed', 100, ?, ?, NULL, NOW(), NOW())",
    [projectId, fpHash || null, clientIp]
  );
}

exports.hashFingerprint = hashFingerprint;

exports.runDemoAudit = async (url, options) => {
  const rawFingerprint = options.rawFingerprint;
  const clientIp = options.clientIp;

  let parsedUrl;
  try {
    parsedUrl = new URL(url);
    if (!['http:', 'https:'].includes(parsedUrl.protocol)) throw new Error();
  } catch {
    throw httpError('URL invalide', 400);
  }

  const ssrfCheck = await validateUrlSSRF(parsedUrl.href);
  if (!ssrfCheck.valid) {
    throw httpError("Cette URL n'est pas valide ou le site n'existe pas. Veuillez saisir une URL valide.", 422);
  }
  parsedUrl = new URL(ssrfCheck.finalUrl);

  const fpHash = rawFingerprint ? hashFingerprint(rawFingerprint) : null;
  await checkDemoQuota(fpHash, clientIp);

  logger.info(`[demo] Lancement audit demo pour ${parsedUrl.href} (ip=${clientIp})`);

  const { runAudit } = require('../audit-engine');
  const results = await runAudit(parsedUrl.href, 'demo', () => {});

  await recordDemoAudit(parsedUrl.href, fpHash, clientIp);

  return {
    url: parsedUrl.href,
    globalScore: results.globalScore,
    categoryScores: results.categoryScores,
    issues: results.issues.slice(0, 20),
    source: 'static',
  };
};
