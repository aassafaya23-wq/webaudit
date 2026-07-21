/**
 * Audits Model ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â°tape 4 (file MySQL/MariaDB) + ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â°tape 5 (historique/dashboard) + ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â°tape 7 (fusion scores IA)
 */

const { pool } = require('../../config/database');

class AuditsModel {
  /**
   * CrÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©er un nouvel audit
   */
  static async create(projectId, userId, triggerType = 'manual') {
    const [result] = await pool.query(
      `INSERT INTO audits (project_id, user_id, trigger_type, status, progress, created_at)
       VALUES (?, ?, ?, 'pending', 0, NOW())`,
      [projectId, userId, triggerType]
    );
    return result.insertId;
  }

  /**
   * RÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©cupÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©rer un audit par ID
   */
  static async findById(auditId) {
    const [rows] = await pool.query('SELECT * FROM audits WHERE id = ?', [auditId]);
    return rows[0];
  }

  /**
   * RÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©clame le prochain audit pending, de faÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â§on compatible MySQL ET MariaDB
   * (SKIP LOCKED n'existe que sur MySQL 8.0+, pas sur MariaDB).
   *
   * MÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©thode : un UPDATE atomique avec ORDER BY + LIMIT 1 rÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©clame directement
   * la ligne (status pending -> running) sans lecture prÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©alable. Un UPDATE
   * unique sur une seule ligne est intrinsÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¨quement atomique dans les deux
   * moteurs : si deux workers l'exÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©cutent en mÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âªme temps, un seul verrouillera
   * effectivement la ligne ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â l'autre appel ORDER BY+LIMIT retombera sur la
   * ligne suivante ou sur aucune ligne. On vÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©rifie ensuite affectedRows pour
   * savoir si CE worker a bien rÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©clamÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â© une ligne, puis on la relit.
   *
   * @param {string} workerId - identifiant du worker (hostname:pid)
   * @returns {Promise<Object|null>} l'audit rÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©clamÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â© (avec p.url), ou null si aucun disponible
   */
  static async claimNext(workerId) {
    const conn = await pool.getConnection();
    try {
      // 1) Trouver l'id du plus ancien pending (lecture simple, pas de verrou spÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©cial nÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©cessaire ici)
      const [candidates] = await conn.query(
        `SELECT id FROM audits WHERE status = 'pending' AND attempts < 3 ORDER BY created_at ASC LIMIT 1`
      );
      if (candidates.length === 0) return null;

      const candidateId = candidates[0].id;

      // 2) RÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©clamer ATOMIQUEMENT cette ligne prÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©cise : l'UPDATE ne rÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©ussit
      // (affectedRows > 0) que si elle est encore 'pending' au moment de
      // l'exÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©cution ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â si un autre worker l'a prise entre-temps, affectedRows = 0.
      const [result] = await conn.query(
        `UPDATE audits SET status = 'running', locked_by = ?, locked_at = NOW()
         WHERE id = ? AND status = 'pending'`,
        [workerId, candidateId]
      );

      if (result.affectedRows === 0) {
        // Un autre worker a ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©tÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â© plus rapide sur cette ligne prÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©cise ; on
        // rÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©essaiera au prochain tick de polling plutÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â´t que de boucler ici.
        return null;
      }

      // 3) Relire la ligne rÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©clamÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©e avec le JOIN pour rÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©cupÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©rer l'URL du projet
      const [rows] = await conn.query(
        `SELECT 
           a.id,
           a.project_id,
           a.user_id,
           a.trigger_type,
           a.status,
           a.progress,
           a.current_step,
           a.attempts,
           a.locked_at,
           a.locked_by,
           a.error_message,
           a.global_score,
           a.category_scores,
           a.raw_results,
           a.client_fp,
           a.client_ip,
           a.started_at,
           a.finished_at,
           a.created_at,
           p.url
         FROM audits a
         JOIN projects p ON a.project_id = p.id
         WHERE a.id = ?`,
        [candidateId]
      );

      return rows[0] || null;
    } finally {
      conn.release();
    }
  }

  /**
   * Mettre ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â  jour le statut et la progression
   */
  static async updateProgress(auditId, status, progress, currentStep) {
    await pool.query(
      'UPDATE audits SET status = ?, progress = ?, current_step = ?, locked_at = NOW() WHERE id = ?',
      [status, progress, currentStep, auditId]
    );
  }

  /**
   * Sauvegarder les rÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©sultats
   */
  static async saveResults(auditId, globalScore, categoryScores, issues) {
    const rawResults = JSON.stringify(issues);
    const categoryScoresJson = JSON.stringify(categoryScores);

    await pool.query(
      `UPDATE audits 
       SET status = 'completed', progress = 100, global_score = ?, category_scores = ?, 
           raw_results = ?, finished_at = NOW(), locked_at = NULL, locked_by = NULL
       WHERE id = ?`,
      [globalScore, categoryScoresJson, rawResults, auditId]
    );

    // Sauvegarder les issues. La catÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©gorie ENUM valide (security, speed, seo,
    // content, geo, design, stack) doit venir de l'analyzer lui-mÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âªme ou du
    // catalogue de scoring ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â la dÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©duire du prÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©fixe du code (ex: "SEC_..."
    // -> "sec") est incorrect car "sec" ne correspond ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â  aucune valeur ENUM.
    const { ISSUE_CODE_CATALOG } = require('../../audit-engine/services/score.service');
    const CODE_PREFIX_TO_CATEGORY = {
      SEC: 'security', SPEED: 'speed', SEO: 'seo', CONTENT: 'content',
      GEO: 'geo', DESIGN: 'design', STACK: 'stack',
    };

    for (const issue of issues) {
      const category =
        issue.category ||
        ISSUE_CODE_CATALOG[issue.code]?.category ||
        CODE_PREFIX_TO_CATEGORY[issue.code.split('_')[0]] ||
        'stack'; // valeur ENUM de repli si vraiment impossible ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â  dÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©terminer

      await pool.query(
        `INSERT INTO issues (audit_id, category, severity, code, title, details)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [auditId, category, issue.severity, issue.code, issue.title, JSON.stringify(issue)]
      );
    }
  }

  /**
   * ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â°tape 7 ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Fusionne 50/50 les scores Content et Design dÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©terministes
   * (dÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©jÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â  en base) avec ceux renvoyÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©s par l'IA (rÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©daction + vision), puis
   * recalcule le score global. Idempotent si rappelÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â© (n'ajoute pas d'issues).
   * @param {number} auditId
   * @param {{contentScore?: number, designScore?: number}} aiScores
   * @param {Function} calculateGlobalScore - injectÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â© pour ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©viter une dÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©pendance circulaire
   */
  static async mergeContentDesignScores(auditId, aiScores, calculateGlobalScore) {
    const [rows] = await pool.query('SELECT category_scores FROM audits WHERE id = ?', [auditId]);
    if (!rows.length) return;

    const categoryScores = rows[0].category_scores || {};

    if (Number.isFinite(aiScores.contentScore) && Number.isFinite(categoryScores.content)) {
      categoryScores.content = Math.round((categoryScores.content + aiScores.contentScore) / 2);
    }
    if (Number.isFinite(aiScores.designScore) && Number.isFinite(categoryScores.design)) {
      categoryScores.design = Math.round((categoryScores.design + aiScores.designScore) / 2);
    }

    const globalScore = calculateGlobalScore(categoryScores, Object.keys(categoryScores));

    await pool.query(
      'UPDATE audits SET category_scores = ?, global_score = ? WHERE id = ?',
      [JSON.stringify(categoryScores), globalScore, auditId]
    );
  }

  /**
   * Marquer un audit comme ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©chouÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©
   */
  static async markFailed(auditId, errorMessage) {
    await pool.query(
      `UPDATE audits 
       SET status = 'failed', error_message = ?, locked_at = NULL, locked_by = NULL, finished_at = NOW()
       WHERE id = ?`,
      [errorMessage, auditId]
    );
  }

  /**
   * RÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©cupÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©rer les audits d'un projet (paginÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©s)
   */
  static async findByProject(projectId, limit = 20, offset = 0) {
    const [rows] = await pool.query(
      `SELECT * FROM audits WHERE project_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [projectId, limit, offset]
    );
    return rows;
  }

  /**
   * RÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©cupÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©rer les issues d'un audit
   */
  static async findIssues(auditId, filters = {}) {
    let query = 'SELECT * FROM issues WHERE audit_id = ?';
    const params = [auditId];

    if (filters.category) {
      query += ' AND category = ?';
      params.push(filters.category);
    }

    if (filters.severity) {
      query += ' AND severity = ?';
      params.push(filters.severity);
    }

    const [rows] = await pool.query(query, params);
    return rows;
  }

  /**
   * Compter les audits d'un utilisateur aujourd'hui
   */
  static async countTodayByUser(userId) {
    const [rows] = await pool.query(
      `SELECT COUNT(*) as count FROM audits 
       WHERE user_id = ? AND DATE(created_at) = CURDATE()`,
      [userId]
    );
    return rows[0].count;
  }

  /**
   * Compter les audits d'une IP aujourd'hui
   */
  static async countTodayByIP(clientIp) {
    const [rows] = await pool.query(
      `SELECT COUNT(*) as count FROM audits 
       WHERE client_ip = ? AND DATE(created_at) = CURDATE()`,
      [clientIp]
    );
    return rows[0].count;
  }

  /**
   * Supprimer un audit
   */
  static async delete(auditId) {
    await pool.query('DELETE FROM issues WHERE audit_id = ?', [auditId]);
    await pool.query('DELETE FROM audits WHERE id = ?', [auditId]);
  }

  /**
   * ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â°tape 5 ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Historique des scores d'un projet (audits complÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©tÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©s)
   */
  static async findHistoryByProject(projectId, limit = 30) {
    const [rows] = await pool.query(
      `SELECT id, global_score, category_scores, created_at, finished_at
       FROM audits
       WHERE project_id = ? AND status = 'completed'
       ORDER BY created_at ASC
       LIMIT ?`,
      [projectId, limit]
    );
    return rows;
  }

  /**
   * ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â°tape 5 ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Stats globales pour le dashboard (BF-16)
   */
  static async getDashboardStats(userId) {
    const [[projectCount]] = await pool.query(
      'SELECT COUNT(*) as count FROM projects WHERE user_id = ?',
      [userId]
    );
    const [[auditStats]] = await pool.query(
      `SELECT COUNT(*) as total, ROUND(AVG(global_score)) as avgScore
       FROM audits WHERE user_id = ? AND status = 'completed'`,
      [userId]
    );
    const [lastAudits] = await pool.query(
      `SELECT a.id, a.global_score, a.status, a.created_at, p.name as projectName, p.id as projectId
       FROM audits a JOIN projects p ON a.project_id = p.id
       WHERE a.user_id = ?
       ORDER BY a.created_at DESC LIMIT 5`,
      [userId]
    );
    return {
      projects: projectCount.count,
      totalAudits: auditStats.total,
      avgScore: auditStats.avgScore,
      lastAudits,
    };
  }
}

module.exports = AuditsModel;