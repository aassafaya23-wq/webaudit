/**
 * Recommendation Service â€” Ã‰tape 7
 * Un seul appel Gemini par audit : recommandations + score content + score
 * design vision (2 screenshots). Repli Ã  2 niveaux (OpenRouter puis base
 * statique) gÃ©rÃ© par ai.service.js ; ici on gÃ¨re l'insertion en base et la
 * fusion 50/50 des scores content/design avec le dÃ©terministe.
 */

const { pool } = require('../config/database');
const logger = require('../utils/logger');
const staticBase = require('../data/recommendations-base.json');
const AiService = require('./ai.service');
const AuditsModel = require('../modules/audits/audits.model');
const { calculateGlobalScore } = require('../audit-engine/services/score.service');

const SEVERITY_PRIORITY = { critical: 1, major: 2, minor: 3, info: 4 };

class RecommendationService {
  /**
   * GÃ©nÃ¨re et stocke les recommandations pour un audit, et fusionne les
   * scores content/design IA avec le dÃ©terministe. Idempotent.
   * @param {number} auditId
   * @param {string|null} siteUrl
   * @param {{screenshots?: {desktop?: string, mobile?: string}, contentText?: string}} [options]
   */
  static async generateForAudit(auditId, siteUrl = null, options = {}) {
    const [[{ count }]] = await pool.query(
      'SELECT COUNT(*) AS count FROM recommendations WHERE audit_id = ?',
      [auditId]
    );
    if (count > 0) return count;

    const [issues] = await pool.query(
      'SELECT id, category, severity, code, title FROM issues WHERE audit_id = ?',
      [auditId]
    );
    if (!issues.length) return 0;

    // 1) Tentative IA (Gemini â†’ OpenRouter â†’ null) : un seul appel couvrant
    // recommandations + content + design vision (screenshots en multimodal).
    let aiResult = null;
    try {
      aiResult = await AiService.generateInsights(issues, {
        siteUrl,
        contentText: options.contentText,
        screenshots: options.screenshots,
      });
    } catch (err) {
      logger.warn(`[Audit ${auditId}] Appel IA Ã©chouÃ©: ${err.message}`);
      aiResult = null;
    }

    const aiRecos = aiResult?.recommendations || null;
    const aiByCode = new Map();
    if (aiRecos) {
      for (const r of aiRecos) {
        if (r && r.code) aiByCode.set(String(r.code).toUpperCase(), r);
      }
    }

    // 1b) Fusion 50/50 des scores content/design avec le dÃ©terministe
    // (les deux catÃ©gories restent 100% dÃ©terministes si l'IA a Ã©chouÃ©).
    if (aiResult && (Number.isFinite(aiResult.contentScore) || Number.isFinite(aiResult.designScore))) {
      try {
        await AuditsModel.mergeContentDesignScores(
          auditId,
          { contentScore: aiResult.contentScore, designScore: aiResult.designScore },
          calculateGlobalScore
        );
      } catch (err) {
        logger.error(`[Audit ${auditId}] Fusion scores content/design Ã©chouÃ©e: ${err.message}`);
      }
    }

    // 2) Insertion : IA si dispo pour ce code, sinon statique
    let inserted = 0;
    let aiUsed = 0;
    for (const issue of issues) {
      const ai = aiByCode.get(String(issue.code || '').toUpperCase());
      const base =
        staticBase[issue.code] ||
        staticBase[`_DEFAULT_${(issue.category || '').toUpperCase()}`] || {
          title: issue.title || 'AmÃ©lioration recommandÃ©e',
          explanation: null,
          how_to_fix: null,
        };

      const title = ai?.title || base.title;
      const explanation = ai?.explanation || base.explanation || null;
      const howToFix = ai?.how_to_fix || base.how_to_fix || null;
      const priority = ai?.priority || SEVERITY_PRIORITY[issue.severity] || 4;
      const source = ai ? aiResult?.source || 'gemini' : 'static';
      if (ai) aiUsed++;

      await pool.query(
        `INSERT INTO recommendations (audit_id, issue_id, priority, title, explanation, how_to_fix, source)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [auditId, issue.id, priority, title, explanation, howToFix, source]
      );
      inserted++;
    }

    logger.info(
      `[Audit ${auditId}] ${inserted} recommandations (${aiUsed} ${aiResult?.source || 'ia'}, ${inserted - aiUsed} static)`
    );
    return inserted;
  }

  /**
   * Liste les recommandations d'un audit (triÃ©es par prioritÃ©).
   */
  static async listByAudit(auditId) {
    const [rows] = await pool.query(
      `SELECT id, issue_id, priority, title, explanation, how_to_fix, source, created_at
       FROM recommendations WHERE audit_id = ? ORDER BY priority ASC, id ASC`,
      [auditId]
    );
    return rows;
  }
}

module.exports = RecommendationService;