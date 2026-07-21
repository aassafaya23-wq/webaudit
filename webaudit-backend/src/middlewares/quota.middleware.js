const { pool } = require('../config/database');
const { fail } = require('../utils/response.util');

/**
 * Quota d'audits : 3 audits manuels / jour / utilisateur (préparé ici, branché à l'étape 4).
 * QUOTA_ENABLED=false en dev court-circuite le middleware.
 * Les audits scheduled/demo ne consomment pas ce quota.
 */
module.exports = async (req, res, next) => {
  if (process.env.QUOTA_ENABLED !== 'true') return next();
  try {
    const limit = Number(process.env.QUOTA_USER_DAILY || 3);
    const [[{ count }]] = await pool.execute(
      `SELECT COUNT(*) AS count FROM audits
       WHERE user_id = ? AND trigger_type = 'manual' AND created_at >= CURDATE()`,
      [req.user.id]
    );
    if (count >= limit) {
      const reset = new Date();
      reset.setHours(24, 0, 0, 0);
      return fail(res, `Limite quotidienne atteinte (${limit} audits/jour). Réinitialisation à ${reset.toISOString()}`, 429);
    }
    return next();
  } catch (err) {
    return next(err);
  }
};
