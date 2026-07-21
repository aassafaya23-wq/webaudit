/**
 * Audits Controller — Étape 4 (+ Étape 9 : audits publics/anonymes)
 * Endpoints HTTP
 */

const AuditsService = require('./audits.service');
const RecommendationService = require('../../services/recommendation.service');
const PdfService = require('../../services/pdf.service');
const { pool } = require('../../config/database');
const { ok, fail } = require('../../utils/response.util');

class AuditsController {
  /**
   * POST /api/v1/audits
   * Créer un nouvel audit (compte requis)
   */
  static async createAudit(req, res) {
    try {
      const { projectId } = req.body;
      const userId = req.user.id;

      const auditId = await AuditsService.createAudit(projectId, userId);

      // Retourner 202 Accepted (audit est en file d'attente)
      return ok(res, { id: auditId, status: 'pending', progress: 0 }, 'Audit queued', 202);
    } catch (err) {
      return fail(res, err.message, err.status || 400);
    }
  }

  /**
   * POST /api/v1/audits/public
   * Étape 9 — Lancer un audit depuis une URL, avec ou sans compte (optionalAuth).
   */
  static async createPublicAudit(req, res) {
    try {
      const { url } = req.body;
      if (!url) return fail(res, 'URL requise', 400);

      const { auditId, anonymous } = await AuditsService.createPublicAudit({
        url,
        userId: req.user?.id || null,
        clientIp: req.ip,
      });

      return ok(res, { id: auditId, status: 'pending', progress: 0, anonymous }, 'Audit queued', 202);
    } catch (err) {
      return fail(res, err.message, err.status || 400);
    }
  }

  /**
   * GET /api/v1/audits/:id
   * Récupérer un audit complet (accessible en public si audit anonyme)
   */
  static async getAudit(req, res) {
    try {
      await AuditsService.assertReadable(req.params.id, req.user?.id || null);
      const audit = await AuditsService.getAudit(req.params.id);
      return ok(res, audit);
    } catch (err) {
      return fail(res, err.message || 'Audit not found', err.status || 404);
    }
  }

  /**
   * GET /api/v1/audits/:id/status
   * Récupérer le statut simple (accessible en public si audit anonyme)
   */
  static async getAuditStatus(req, res) {
    try {
      await AuditsService.assertReadable(req.params.id, req.user?.id || null);
      const status = await AuditsService.getAuditStatus(req.params.id);
      return ok(res, status);
    } catch (err) {
      return fail(res, err.message || 'Audit not found', err.status || 404);
    }
  }

  /**
   * GET /api/v1/audits/:id/issues
   * Récupérer les issues filtrées (accessible en public si audit anonyme)
   */
  static async getAuditIssues(req, res) {
    try {
      await AuditsService.assertReadable(req.params.id, req.user?.id || null);
      const { category, severity } = req.query;
      const issues = await AuditsService.getAuditIssues(req.params.id, { category, severity });
      return ok(res, {
        auditId: req.params.id,
        issues,
        total: issues.length,
      });
    } catch (err) {
      return fail(res, err.message || 'Audit not found', err.status || 404);
    }
  }

  /**
   * DELETE /api/v1/audits/:id
   * Supprimer un audit
   */
  static async removeAudit(req, res) {
    try {
      await AuditsService.removeAudit(req.params.id);
      return ok(res, {}, 'Audit deleted');
    } catch (err) {
      return fail(res, 'Audit not found', 404);
    }
  }

  /**
   * GET /api/v1/projects/:projectId/audits
   * Lister les audits d'un projet
   */
  static async listProjectAudits(req, res) {
    try {
      const { page = 1 } = req.query;
      const audits = await AuditsService.listProjectAudits(req.params.projectId, page, 20);
      return ok(res, { audits, projectId: req.params.projectId });
    } catch (err) {
      return fail(res, err.message, 400);
    }
  }

  /**
   * GET /api/v1/audits/compare
   * Comparer deux audits
   */
  static async compareAudits(req, res) {
    try {
      const { a, b } = req.query;
      if (!a || !b) {
        return fail(res, 'Missing auditId parameters: a, b', 400);
      }

      const comparison = await AuditsService.compareAudits(parseInt(a), parseInt(b));
      return ok(res, comparison);
    } catch (err) {
      return fail(res, err.message, 404);
    }
  }

  /**
   * GET /api/v1/projects/:projectId/history
   * Étape 5 — Historique des scores d'un projet (BF-11)
   */
  static async getProjectHistory(req, res) {
    try {
      const history = await AuditsService.getProjectHistory(req.params.projectId, req.user.id);
      return ok(res, { projectId: req.params.projectId, history });
    } catch (err) {
      return fail(res, err.message, err.status || 404);
    }
  }

  /**
   * GET /api/v1/dashboard/stats
   * Étape 5 — Stats du tableau de bord (BF-16)
   */
  static async getDashboardStats(req, res) {
    try {
      const stats = await AuditsService.getDashboardStats(req.user.id);
      return ok(res, stats);
    } catch (err) {
      return fail(res, err.message, 400);
    }
  }
  /**
   * GET /api/v1/audits/:id/recommendations — Étape 7
   */
  static async getRecommendations(req, res) {
    try {
      const recommendations = await RecommendationService.listByAudit(req.params.id);
      return ok(res, { auditId: req.params.id, recommendations });
    } catch (err) {
      return fail(res, err.message, 400);
    }
  }
  /**
   * GET /api/v1/audits/:id/pdf — Étape 7 (BF-15)
   */
  static async exportPdf(req, res) {
    try {
      const auditId = req.params.id;
      const [[audit]] = await pool.query(
        `SELECT a.*, p.url FROM audits a JOIN projects p ON a.project_id = p.id WHERE a.id = ?`,
        [auditId]
      );
      if (!audit || audit.status !== 'completed') {
        return fail(res, 'Audit not found or not completed', 404);
      }
      const [issues] = await pool.query('SELECT * FROM issues WHERE audit_id = ?', [auditId]);
      const recommendations = await RecommendationService.listByAudit(auditId);

      return PdfService.generateAuditPdf(res, { audit, url: audit.url, issues, recommendations });
    } catch (err) {
      return fail(res, err.message, 500);
    }
  }
}

module.exports = AuditsController;