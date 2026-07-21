/**
 * Score Service — Étape 4
 * Scoring global sur 7 catégories avec redistribution de poids
 */

// Poids par défaut (%)
const CATEGORY_WEIGHTS = {
  security: 20,
  speed: 20,
  seo: 15,
  content: 15,
  geo: 10,
  design: 10,
  stack: 10,
};

// Catalogue complet des codes d'issue + points de pénalité
const ISSUE_CODE_CATALOG = {
  // SECURITY
  SEC_NO_HTTPS: { category: 'security', severity: 'critical', penalty: 30 },
  SEC_NO_HSTS: { category: 'security', severity: 'major', penalty: 8 },
  SEC_NO_CSP: { category: 'security', severity: 'major', penalty: 5 },
  SEC_NO_XFRAME: { category: 'security', severity: 'major', penalty: 3 },
  SEC_NO_XTYPE: { category: 'security', severity: 'minor', penalty: 2 },
  SEC_NO_REFERRER: { category: 'security', severity: 'minor', penalty: 1 },
  SEC_CERT_EXPIRING: { category: 'security', severity: 'major', penalty: 5 },
  SEC_CERT_EXPIRED: { category: 'security', severity: 'critical', penalty: 30 },
  SEC_SENSITIVE_FILE_EXPOSED: { category: 'security', severity: 'critical', penalty: 15 },
  SEC_SERVER_VERSION_EXPOSED: { category: 'security', severity: 'minor', penalty: 2 },

  // SPEED
  SPEED_SLOW_LCP: { category: 'speed', severity: 'major', penalty: 30 },
  SPEED_LARGE_PAGE: { category: 'speed', severity: 'major', penalty: 15 },
  SPEED_UNOPTIMIZED_IMAGES: { category: 'speed', severity: 'minor', penalty: 5 },
  SPEED_BLOCKING_JS: { category: 'speed', severity: 'minor', penalty: 3 },
  SPEED_HIGH_CLS: { category: 'speed', severity: 'minor', penalty: 3 },
  SPEED_HIGH_INP: { category: 'speed', severity: 'minor', penalty: 2 },
  SPEED_HIGH_TTFB: { category: 'speed', severity: 'minor', penalty: 2 },

  // SEO
  SEO_MISSING_TITLE: { category: 'seo', severity: 'critical', penalty: 20 },
  SEO_SHORT_TITLE: { category: 'seo', severity: 'major', penalty: 5 },
  SEO_LONG_TITLE: { category: 'seo', severity: 'minor', penalty: 2 },
  SEO_MISSING_META_DESC: { category: 'seo', severity: 'critical', penalty: 15 },
  SEO_SHORT_META_DESC: { category: 'seo', severity: 'minor', penalty: 3 },
  SEO_LONG_META_DESC: { category: 'seo', severity: 'minor', penalty: 2 },
  SEO_MISSING_H1: { category: 'seo', severity: 'critical', penalty: 15 },
  SEO_MULTIPLE_H1: { category: 'seo', severity: 'major', penalty: 8 },
  SEO_INVALID_HEADING_HIERARCHY: { category: 'seo', severity: 'minor', penalty: 3 },
  SEO_MISSING_ALT: { category: 'seo', severity: 'minor', penalty: 2 },
  SEO_MISSING_CANONICAL: { category: 'seo', severity: 'major', penalty: 5 },
  SEO_MISSING_OPENGRAPH: { category: 'seo', severity: 'info', penalty: 0 },
  SEO_MISSING_ROBOTS: { category: 'seo', severity: 'major', penalty: 5 },
  SEO_MISSING_SITEMAP: { category: 'seo', severity: 'major', penalty: 3 },
  SEO_MISSING_LANG: { category: 'seo', severity: 'minor', penalty: 2 },
  SEO_MISSING_HREFLANG: { category: 'seo', severity: 'info', penalty: 0 },

  // DESIGN
  DESIGN_NO_VIEWPORT: { category: 'design', severity: 'critical', penalty: 25 },
  DESIGN_WCAG_VIOLATION: { category: 'design', severity: 'major', penalty: 5 },
  DESIGN_SMALL_FONTS: { category: 'design', severity: 'minor', penalty: 3 },
  DESIGN_SMALL_TOUCH_TARGETS: { category: 'design', severity: 'minor', penalty: 2 },
  DESIGN_TOO_MANY_FONTS: { category: 'design', severity: 'minor', penalty: 1 },
  DESIGN_CONSOLE_ERRORS: { category: 'design', severity: 'minor', penalty: 2 },
  DESIGN_LIGHTHOUSE_LOW_A11Y: { category: 'design', severity: 'major', penalty: 8 },

  // CONTENT
  CONTENT_THIN: { category: 'content', severity: 'major', penalty: 15 },
  CONTENT_SHORT: { category: 'content', severity: 'minor', penalty: 5 },
  CONTENT_POOR_READABILITY: { category: 'content', severity: 'minor', penalty: 3 },
  CONTENT_DUPLICATE_PARAGRAPHS: { category: 'content', severity: 'minor', penalty: 2 },
  CONTENT_MISSING_STRUCTURE: { category: 'content', severity: 'minor', penalty: 2 },
  CONTENT_IMAGES_NO_CONTEXT: { category: 'content', severity: 'minor', penalty: 1 },

  // GEO — Generative Engine Optimization ⭐
  GEO_AI_BOTS_BLOCKED: { category: 'geo', severity: 'info', penalty: 0 },
  GEO_NO_LLMS_TXT: { category: 'geo', severity: 'minor', penalty: 3 },
  GEO_NO_STRUCTURED_DATA: { category: 'geo', severity: 'minor', penalty: 5 },
  GEO_MISSING_CORE_SCHEMA: { category: 'geo', severity: 'minor', penalty: 3 },
  GEO_NO_SEMANTIC_HTML: { category: 'geo', severity: 'minor', penalty: 2 },
  GEO_LONG_PARAGRAPHS: { category: 'geo', severity: 'info', penalty: 0 },
  GEO_MISSING_HREFLANG: { category: 'geo', severity: 'info', penalty: 0 },
  GEO_MISSING_LANG: { category: 'geo', severity: 'minor', penalty: 1 },
  GEO_THIN_CONTENT: { category: 'geo', severity: 'major', penalty: 10 },

  // STACK
  STACK_EOL_VERSION: { category: 'stack', severity: 'major', penalty: 10 },
  STACK_SERVER_VERSION_EXPOSED: { category: 'stack', severity: 'minor', penalty: 3 },
  STACK_NO_FRAMEWORK: { category: 'stack', severity: 'info', penalty: 0 },
};

// Multiplicateurs de sévérité pour ajustement du score
const SEVERITY_MULTIPLIERS = {
  critical: 1.5,
  major: 1.0,
  minor: 0.5,
  info: 0.1,
};

/**
 * Calcule le score global à partir des scores par catégorie
 * @param {Object} categoryScores - {security: 85, speed: 90, ...}
 * @param {Array<string>} availableCategories - Catégories disponibles (pour redistribution)
 * @returns {number} Score global 0-100
 */
function calculateGlobalScore(categoryScores, availableCategories) {
  const available = availableCategories || Object.keys(CATEGORY_WEIGHTS);

  // Redistribuer les poids proportionnellement
  const totalWeight = available.reduce((sum, cat) => sum + (CATEGORY_WEIGHTS[cat] || 0), 0);
  const weightMultiplier = 100 / totalWeight; // Pour ramener à 100%

  let globalScore = 0;

  for (const category of available) {
    const categoryScore = categoryScores[category] || 0;
    const originalWeight = CATEGORY_WEIGHTS[category] || 0;
    const redistributedWeight = (originalWeight * weightMultiplier) / 100;

    globalScore += categoryScore * redistributedWeight;
  }

  return Math.round(globalScore);
}

/**
 * Ajuste le score global en fonction des issues
 * @param {number} baseScore - Score initial
 * @param {Array} issues - Issues détectées
 * @returns {number} Score ajusté
 */
function adjustScoreForIssues(baseScore, issues) {
  let totalPenalty = 0;

  for (const issue of issues) {
    const codeInfo = ISSUE_CODE_CATALOG[issue.code];
    if (codeInfo && codeInfo.penalty) {
      const multiplier = SEVERITY_MULTIPLIERS[codeInfo.severity] || 1;
      totalPenalty += codeInfo.penalty * multiplier;
    }
  }

  return Math.max(0, Math.round(baseScore - totalPenalty));
}

/**
 * Pénalité générique pour les codes dynamiques non catalogués (ex :
 * DESIGN_AXE_<regle> — une entrée par règle axe-core violée, trop nombreuses
 * pour être listées une à une dans ISSUE_CODE_CATALOG). Basée uniquement sur
 * la severity fournie par l'analyzer lui-même.
 */
const GENERIC_PENALTY_BY_SEVERITY = { critical: 15, major: 6, minor: 2, info: 0.5 };
const DYNAMIC_CODE_PREFIXES = [{ prefix: 'DESIGN_AXE_', category: 'design' }];

/**
 * Calcule les scores par catégorie à partir des issues
 * @param {Array} issues - Issues détectées
 * @returns {Object} {security: 85, speed: 90, ...}
 */
function calculateCategoryScores(issues) {
  const categoryScores = {
    security: 100,
    speed: 100,
    seo: 100,
    content: 100,
    geo: 100,
    design: 100,
    stack: 100,
  };

  // Appliquer les pénalités par catégorie
  for (const issue of issues) {
    const codeInfo = ISSUE_CODE_CATALOG[issue.code];
    if (codeInfo) {
      const category = codeInfo.category;
      const multiplier = SEVERITY_MULTIPLIERS[codeInfo.severity] || 1;
      categoryScores[category] -= codeInfo.penalty * multiplier;
      continue;
    }

    // Code non catalogué : vérifier les préfixes dynamiques connus
    const dynamicMatch = DYNAMIC_CODE_PREFIXES.find((d) => issue.code?.startsWith(d.prefix));
    if (dynamicMatch) {
      const penalty = GENERIC_PENALTY_BY_SEVERITY[issue.severity] ?? 2;
      categoryScores[dynamicMatch.category] -= penalty;
    }
  }

  // Plafonner à 0-100
  Object.keys(categoryScores).forEach((cat) => {
    categoryScores[cat] = Math.max(0, Math.min(100, categoryScores[cat]));
  });

  return categoryScores;
}

module.exports = {
  calculateGlobalScore,
  adjustScoreForIssues,
  calculateCategoryScores,
  CATEGORY_WEIGHTS,
  SEVERITY_MULTIPLIERS,
  ISSUE_CODE_CATALOG,
};