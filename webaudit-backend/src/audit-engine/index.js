/**
 * Audit Engine — Étape 4
 * Orchestrateur principal - lance 7 analyzers en parallèle
 */

const logger = require('../utils/logger');
const { collectAuditData, parseHtml } = require('./utils/collector');
const { analyzePerformance } = require('./analyzers/performance.analyzer');
const { analyzeSEO } = require('./analyzers/seo.analyzer');
const { analyzeSecurity } = require('./analyzers/security.analyzer');
const { analyzeDesign } = require('./analyzers/design.analyzer');
const { analyzeTechnology } = require('./analyzers/technology.analyzer');
const { analyzeGEO } = require('./analyzers/geo.analyzer');
const { analyzeContent } = require('./analyzers/content.analyzer');
const {
  calculateGlobalScore,
  calculateCategoryScores,
  ISSUE_CODE_CATALOG,
} = require('./services/score.service');

/**
 * Extrait un texte brut représentatif du contenu principal de la page,
 * pour l'évaluation rédactionnelle par l'IA (étape 7). Même sélecteur que
 * content.analyzer.js pour rester cohérent avec le score déterministe.
 * @param {string} html
 * @returns {string}
 */
function extractContentText(html) {
  if (!html) return '';
  try {
    const $ = parseHtml(html);
    const main = $('main, article, .content, [role="main"]').text() || $('body').text();
    return main.replace(/\s+/g, ' ').trim();
  } catch {
    return '';
  }
}

/**
 * Lancer un audit complet
 * @param {string} url - URL à auditer
 * @param {number} auditId - ID de l'audit
 * @param {Function} updateProgress - Callback progress
 * @returns {Promise<Object>} Résultats d'audit
 */
async function runAudit(url, auditId, updateProgress) {
  try {
    // 0. Collecte unique de données (10%)
    updateProgress(0, 'collect', 'Collecting data...');
    const data = await collectAuditData(url, auditId);

    if (data.error) {
      throw new Error(`Data collection failed: ${data.error}`);
    }

    // 1-7. Lancer les 7 analyzers en parallèle.
    // Chaque analyzer est enveloppé pour ne jamais rejeter : en cas d'erreur, on
    // renvoie quand même son `name` (avant, l'erreur remplaçait le nom dans
    // Promise.allSettled → la catégorie disparaissait complètement du score).
    updateProgress(10, 'analyze', 'Running analyzers...');

    const wrap = (name, promise) =>
      promise
        .then((result) => ({ name, ...result }))
        .catch((err) => {
          logger.warn(`[Audit ${auditId}] Analyzer "${name}" failed: ${err.message}`);
          return {
            name,
            score: null,
            issues: [{ code: `${name.toUpperCase()}_ANALYZER_ERROR`, severity: 'info', title: `Analyse ${name} indisponible (${err.message})` }],
          };
        });

    const analyzerResults = await Promise.all([
      wrap('speed', analyzePerformance(data, auditId)),
      wrap('seo', analyzeSEO(data, auditId)),
      wrap('security', analyzeSecurity(data, auditId)),
      wrap('design', analyzeDesign(data, auditId)),
      wrap('stack', analyzeTechnology(data, auditId)),
      wrap('geo', analyzeGEO(data, auditId)),
      wrap('content', analyzeContent(data, auditId)),
    ]);

    // Consolider les issues, puis calculer les scores par catégorie à partir du
    // catalogue de pénalités (source de vérité unique — plus de score figé
    // renvoyé par un analyzer individuel).
    const allIssues = [];
    for (const result of analyzerResults) {
      allIssues.push(...(result.issues || []));
    }

    const categoryScores = calculateCategoryScores(allIssues);

    // Cas particulier "speed" : quand PageSpeed Insights est configuré, son score
    // Lighthouse est plus fiable que le comptage de pénalités seul → on le moyenne.
    const speedResult = analyzerResults.find((r) => r.name === 'speed');
    if (speedResult && typeof speedResult.score === 'number') {
      categoryScores.speed = Math.round((categoryScores.speed + speedResult.score) / 2);
    }

    // Calculer le score global
    const globalScore = calculateGlobalScore(categoryScores, Object.keys(categoryScores));

    updateProgress(80, 'aggregate', 'Aggregating results...');

    return {
      globalScore,
      categoryScores,
      issues: allIssues,
      rawResults: allIssues,
      // Transmis au worker pour l'appel Gemini unique (étape 7) : screenshots
      // en entrée multimodale (design vision) + extrait de texte (content score).
      screenshots: data.screenshots,
      contentText: extractContentText(data.html),
    };
  } catch (err) {
    logger.error(`[Audit ${auditId}] Audit failed:`, err.message);
    throw err;
  }
}

module.exports = { runAudit };