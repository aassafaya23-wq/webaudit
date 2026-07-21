/**
 * Audits Service — Étape 4
 * Logique métier des audits
 */

const AuditsModel = require('./audits.model');
const ProjectsModel = require('../projects/projects.model');
const ProjectsService = require('../projects/projects.service');
const logger = require('../../utils/logger');

const httpError = (message, status) => Object.assign(new Error(message), { status, expose: true });

class AuditsService {
  /**
   * Créer un nouvel audit
   */
  static async createAudit(projectId, userId) {
    // Vérifier que le projet existe et appartient à l'utilisateur
    const project = await ProjectsModel.findById(projectId, userId);
    if (!project) {
      throw new Error('Project not found or unauthorized');
    }

    const auditId = await AuditsModel.create(projectId, userId, 'manual');
    logger.info(`Audit ${auditId} created for project ${projectId}`);

    return auditId;
  }

  /**
   * Étape 9 — Lancer un audit directement depuis une URL, sans compte requis.
   * Si l'utilisateur est connecté (req.user présent), l'audit lui est rattaché.
   * Sinon, un projet anonyme est créé et l'audit est rattaché à l'IP (anti-abus + popup login).
   */
  static async createPublicAudit({ url, userId, clientIp }) {
    const validUrl = await ProjectsService.validateUrl(url);

    const anonQuotaEnabled = process.env.QUOTA_ENABLED === 'true';
    if (!userId && anonQuotaEnabled) {
      const limit = Number(process.env.QUOTA_ANON_DAILY || 1);
      const count = await AuditsModel.countTodayByIP(clientIp);
      if (count >= limit) {
        throw httpError(
          `Limite d'audits gratuits atteinte pour aujourd'hui (${limit}/jour sans compte). Créez un compte gratuit pour continuer.`,
          429
        );
      }
    }

    const projectId = userId
      ? await ProjectsModel.create({ userId, name: validUrl, url: validUrl, description: null })
      : await ProjectsModel.createAnonymous({ name: validUrl, url: validUrl, clientIp });

    const auditId = await AuditsModel.create(projectId, userId || null, 'manual');
    logger.info(`Audit ${auditId} created for project ${projectId} (${userId ? 'user ' + userId : 'anonymous, ip ' + clientIp})`);

    return { auditId, projectId, anonymous: !userId };
  }

  /**
   * Vérifie qu'un audit est lisible par le visiteur courant : le sien, ou anonyme (public).
   */
  static async assertReadable(auditId, userId) {
    const audit = await AuditsModel.findById(auditId);
    if (!audit) throw httpError('Audit not found', 404);
    if (audit.user_id && audit.user_id !== userId) {
      throw httpError('Audit not found', 404);
    }
    return audit;
  }

  /**
   * Récupérer le statut d'un audit
   */
  static async getAuditStatus(auditId) {
    const audit = await AuditsModel.findById(auditId);
    if (!audit) {
      throw new Error('Audit not found');
    }

    return {
      id: audit.id,
      status: audit.status,
      progress: audit.progress,
      currentStep: audit.current_step,
      globalScore: audit.global_score,
      createdAt: audit.created_at,
      finishedAt: audit.finished_at,
    };
  }

  /**
   * Récupérer un audit complet
   */
  static async getAudit(auditId) {
    const audit = await AuditsModel.findById(auditId);
    if (!audit) {
      throw new Error('Audit not found');
    }

    const issues = await AuditsModel.findIssues(auditId);

    return {
      id: audit.id,
      projectId: audit.project_id,
      status: audit.status,
      progress: audit.progress,
      globalScore: audit.global_score,
      categoryScores: audit.category_scores || {},
      issues,
      createdAt: audit.created_at,
      finishedAt: audit.finished_at,
    };
  }

  /**
   * Récupérer les issues filtrées
   */
  static async getAuditIssues(auditId, filters = {}) {
    const issues = await AuditsModel.findIssues(auditId, filters);
    return issues;
  }

  /**
   * Lister les audits d'un projet
   */
  static async listProjectAudits(projectId, page = 1, limit = 20) {
    const offset = (page - 1) * limit;
    const audits = await AuditsModel.findByProject(projectId, limit, offset);

    return audits.map((audit) => ({
      id: audit.id,
      status: audit.status,
      globalScore: audit.global_score,
      categoryScores: audit.category_scores || {},
      createdAt: audit.created_at,
      finishedAt: audit.finished_at,
    }));
  }

  /**
   * Supprimer un audit
   */
  static async removeAudit(auditId) {
    await AuditsModel.delete(auditId);
    logger.info(`Audit ${auditId} deleted`);
  }

  /**
   * Comparer deux audits
   */
  static async compareAudits(auditId1, auditId2) {
    const audit1 = await this.getAudit(auditId1);
    const audit2 = await this.getAudit(auditId2);

    const difference = audit2.globalScore - audit1.globalScore;
    const categoryDifferences = {};

    for (const category of Object.keys(audit1.categoryScores)) {
      categoryDifferences[category] = {
        score1: audit1.categoryScores[category],
        score2: audit2.categoryScores[category],
        change: (audit2.categoryScores[category] || 0) - (audit1.categoryScores[category] || 0),
      };
    }

    return {
      audit1: {
        id: audit1.id,
        date: audit1.createdAt,
        score: audit1.globalScore,
        scores: audit1.categoryScores,
      },
      audit2: {
        id: audit2.id,
        date: audit2.createdAt,
        score: audit2.globalScore,
        scores: audit2.categoryScores,
      },
      improvement: difference,
      differences: categoryDifferences,
    };
  }

  /**
   * Étape 5 — Historique d'un projet (vérifie l'appartenance)
   */
  static async getProjectHistory(projectId, userId) {
    const project = await ProjectsModel.findById(projectId, userId);
    if (!project) {
      throw httpError('Project not found', 404);
    }
    const rows = await AuditsModel.findHistoryByProject(projectId);
    return rows.map((a) => ({
      id: a.id,
      globalScore: a.global_score,
      categoryScores: a.category_scores || {},
      createdAt: a.created_at,
      finishedAt: a.finished_at,
    }));
  }

  /**
   * Étape 5 — Stats dashboard (BF-16)
   */
  static async getDashboardStats(userId) {
    return AuditsModel.getDashboardStats(userId);
  }
}

module.exports = AuditsService;