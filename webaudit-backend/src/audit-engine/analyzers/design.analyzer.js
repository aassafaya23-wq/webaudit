/**
 * Design / Accessibilité Analyzer — Étape 4
 * Combine :
 *  - Lighthouse partiel (accessibility, best-practices) + axe-core (WCAG 2.1),
 *    exécutés dans collector.js sur la page déjà ouverte (data.designAudit)
 *  - Règles maison sur le HTML statique (viewport, polices, images, boutons)
 * Si Lighthouse/axe-core ont échoué (data.designAudit.* === null), on retombe
 * proprement sur les règles Cheerio seules — jamais de crash de l'analyzer.
 */
const logger = require('../../utils/logger');
const { parseHtml } = require('../utils/collector');

// Poids de gravité axe-core -> notre échelle interne
const AXE_IMPACT_TO_SEVERITY = {
  critical: 'critical',
  serious: 'major',
  moderate: 'minor',
  minor: 'info',
};

async function analyzeDesign(data, auditId) {
  logger.info(`[Audit ${auditId}] Analyzing design (Lighthouse + axe-core + règles maison)...`);

  const issues = [];
  const $ = parseHtml(data.html || '');
  const designAudit = data.designAudit || {};

  // ── 1. Règles maison sur le HTML statique ──────────────────────────

  // Viewport meta (indispensable pour le responsive / mobile)
  const viewport = $('meta[name="viewport"]').attr('content');
  if (!viewport) {
    issues.push({
      code: 'DESIGN_NO_VIEWPORT',
      severity: 'critical',
      title: 'Balise <meta name="viewport"> absente — le site n\'est pas responsive',
    });
  }

  // Trop de polices différentes chargées (poids + incohérence visuelle)
  const googleFontsLinks = $('link[href*="fonts.googleapis.com"], link[href*="fonts.google.com"]');
  const inlineFontFamilies = new Set();
  $('style').each((_, el) => {
    const css = $(el).html() || '';
    const matches = css.match(/font-family\s*:\s*[^;]+/gi) || [];
    matches.forEach((m) => inlineFontFamilies.add(m.trim()));
  });
  const fontSourceCount = googleFontsLinks.length + inlineFontFamilies.size;
  if (fontSourceCount > 4) {
    issues.push({
      code: 'DESIGN_TOO_MANY_FONTS',
      severity: 'minor',
      title: `${fontSourceCount} sources de police détectées (> 4)`,
    });
  }

  // Images sans dimensions explicites (cause de layout shift)
  const imagesWithoutSize = $('img').filter((_, el) => !$(el).attr('width') && !$(el).attr('height')).length;
  const totalImages = $('img').length;
  if (totalImages > 0 && imagesWithoutSize / totalImages > 0.5) {
    issues.push({
      code: 'DESIGN_SMALL_TOUCH_TARGETS',
      severity: 'minor',
      title: `${imagesWithoutSize}/${totalImages} images sans width/height définis`,
    });
  }

  // Boutons/liens vides ou sans libellé accessible — gardé en repli si
  // axe-core (plus précis sur ce même critère WCAG 4.1.2) n'est pas dispo.
  if (!designAudit.axeViolations) {
    const unlabeledButtons = $('button, a[role="button"]').filter((_, el) => {
      const text = $(el).text().trim();
      const ariaLabel = $(el).attr('aria-label');
      return !text && !ariaLabel;
    }).length;
    if (unlabeledButtons > 0) {
      issues.push({
        code: 'DESIGN_WCAG_VIOLATION',
        severity: 'major',
        title: `${unlabeledButtons} bouton(s)/lien(s) sans texte ni aria-label (WCAG 4.1.2)`,
      });
    }
  }

  // ── 2. axe-core (WCAG 2.1 réel : contrastes, labels, ARIA, lang) ────
  if (designAudit.axeViolations) {
    for (const v of designAudit.axeViolations) {
      issues.push({
        code: `DESIGN_AXE_${v.id.toUpperCase().replace(/-/g, '_')}`,
        severity: AXE_IMPACT_TO_SEVERITY[v.impact] || 'minor',
        title: `${v.description} (${v.nodesCount} élément(s) concerné(s))`,
      });
    }
    logger.info(`[Audit ${auditId}] axe-core: ${designAudit.axeViolations.length} violation(s) WCAG`);
  } else {
    logger.debug(`[Audit ${auditId}] axe-core indisponible — repli sur règles maison uniquement`);
  }

  // ── 3. Lighthouse partiel (accessibility, best-practices) ───────────
  let lighthouseScore = null;
  if (designAudit.lighthouse) {
    const { accessibility, bestPractices } = designAudit.lighthouse;
    lighthouseScore = Math.round((accessibility + bestPractices) / 2);
    if (accessibility < 70) {
      issues.push({
        code: 'DESIGN_LIGHTHOUSE_LOW_A11Y',
        severity: accessibility < 50 ? 'major' : 'minor',
        title: `Score d'accessibilité Lighthouse faible (${accessibility}/100)`,
      });
    }
  } else {
    logger.debug(`[Audit ${auditId}] Lighthouse indisponible — score basé sur règles maison + axe-core seuls`);
  }

  // ── 4. Erreurs console au chargement ────────────────────────────────
  const consoleErrors = designAudit.consoleErrors || [];
  if (consoleErrors.length > 0) {
    issues.push({
      code: 'DESIGN_CONSOLE_ERRORS',
      severity: consoleErrors.length > 5 ? 'major' : 'minor',
      title: `${consoleErrors.length} erreur(s) JavaScript en console au chargement`,
    });
  }

  // ── Score final ──────────────────────────────────────────────────
  // Pénalités par issue (comme les autres analyzers), moyenné avec le
  // score Lighthouse quand disponible (plus fiable qu'un simple comptage).
  const penaltyScore = Math.max(20, 100 - issues.length * 8);
  const score = lighthouseScore !== null ? Math.round((penaltyScore + lighthouseScore) / 2) : penaltyScore;

  return { score, issues };
}

module.exports = { analyzeDesign };