/**
 * Performance Analyzer — Étape 4 (corrigé)
 * Google PageSpeed Insights + CrUX History
 */

const axios = require('axios');
const logger = require('../../utils/logger');

const PSI_API_KEY = process.env.GOOGLE_PSI_API_KEY;
const CRUX_API_KEY = process.env.GOOGLE_CRUX_API_KEY;

/**
 * Récupérer les scores PageSpeed Insights
 */
async function analyzePSI(url, auditId) {
  if (!PSI_API_KEY) {
    logger.warn(`[Audit ${auditId}] PSI_API_KEY not configured — speed score will be estimated only`);
    return null;
  }

  try {
    const response = await axios.get('https://www.googleapis.com/pagespeedonline/v5/runPagespeed', {
      params: {
        url,
        key: PSI_API_KEY,
        strategy: 'mobile',
        category: ['performance', 'accessibility', 'best-practices', 'seo'],
      },
      timeout: 30000,
    });

    const lh = response.data.lighthouseResult;
    const audits = lh?.audits || {};

    return {
      score: Math.round((lh?.categories?.performance?.score ?? 0) * 100),
      metrics: {
        // displayValue est une chaîne ("1.2 s") — on garde numericValue (ms) pour comparer.
        lcpMs: audits['largest-contentful-paint']?.numericValue ?? null,
        lcpDisplay: audits['largest-contentful-paint']?.displayValue ?? null,
        cls: audits['cumulative-layout-shift']?.numericValue ?? null,
        // FID est déprécié dans Lighthouse récent, remplacé par INP.
        inpMs: audits['interaction-to-next-paint']?.numericValue ?? null,
        ttfbMs: audits['server-response-time']?.numericValue ?? null,
      },
    };
  } catch (err) {
    logger.warn(`[Audit ${auditId}] PSI error: 
${err.response?.data?.error?.message || err.message}`);
    return null;
  }
}

/**
 * Récupérer les données CrUX (utilisateurs réels)
 */
async function analyzeCrUX(url, auditId) {
  if (!CRUX_API_KEY) {
    logger.debug(`[Audit ${auditId}] CRUX_API_KEY not configured`);
    return null;
  }

  try {
    const response = await axios.post(
      'https://chromeuxreport.googleapis.com/v1/records:queryRecord',
      { origin: new URL(url).origin },
      { params: { key: CRUX_API_KEY }, timeout: 10000 }
    );

    const record = response.data.record;
    return {
      hasData: !!record,
      metrics: {
        lcp: record?.metrics?.largest_contentful_paint?.percentiles?.[75],
        cls: record?.metrics?.cumulative_layout_shift?.percentiles?.[75],
        inp: record?.metrics?.interaction_to_next_paint?.percentiles?.[75],
      },
    };
  } catch (err) {
    logger.debug(`[Audit ${auditId}] CrUX data unavailable (low-traffic site): 
${err.response?.data?.error?.message || err.message}`);
    return null;
  }
}

/**
 * Estimation dégradée quand PSI n'est pas configuré : basée uniquement sur ce
 * qu'on a déjà collecté (poids de la page HTML). Beaucoup moins précis que
 * Lighthouse, mais au moins ce n'est pas un chiffre inventé — on le dit
 * clairement via l'issue SPEED_PSI_NOT_CONFIGURED.
 */
function estimateFromPageWeight(data) {
  const bytes = data.html ? Buffer.byteLength(data.html, 'utf8') : 0;
  if (bytes > 3_000_000) return 40;
  if (bytes > 1_500_000) return 60;
  if (bytes > 700_000) return 75;
  return 90;
}

/**
 * Analyzer principal Performance
 */
async function analyzePerformance(data, auditId) {
  logger.info(`[Audit ${auditId}] Analyzing performance...`);

  const issues = [];
  const metrics = { lcpMs: null, cls: null, inpMs: null, ttfbMs: null };
  let score;

  const psiData = await analyzePSI(data.url, auditId);

  if (psiData) {
    Object.assign(metrics, psiData.metrics);
    score = psiData.score;

    if (metrics.lcpMs && metrics.lcpMs > 2500) {
      issues.push({
        code: 'SPEED_SLOW_LCP',
        severity: 'major',
        title: 'Large Contentful Paint (LCP) > 2.5s',
        details: metrics.lcpDisplay || `${Math.round(metrics.lcpMs)}ms`,
      });
    }

    if (metrics.cls && metrics.cls > 0.1) {
      issues.push({
        code: 'SPEED_HIGH_CLS',
        severity: 'minor',
        title: 'Cumulative Layout Shift (CLS) > 0.1',
        details: `CLS: ${metrics.cls}`,
      });
    }

    if (metrics.inpMs && metrics.inpMs > 200) {
      issues.push({
        code: 'SPEED_HIGH_INP',
        severity: 'minor',
        title: 'Interaction to Next Paint (INP) > 200ms',
        details: `INP: ${Math.round(metrics.inpMs)}ms`,
      });
    }

    if (metrics.ttfbMs && metrics.ttfbMs > 600) {
      issues.push({
        code: 'SPEED_HIGH_TTFB',
        severity: 'minor',
        title: 'Time to First Byte (TTFB) > 600ms',
        details: `TTFB: ${Math.round(metrics.ttfbMs)}ms`,
      });
    }
  } else {
    score = estimateFromPageWeight(data);
    issues.push({
      code: 'SPEED_PSI_NOT_CONFIGURED',
      severity: 'info',
      title: 'Score vitesse estimé (PageSpeed Insights non configuré)',
      details: 'Ajoutez GOOGLE_PSI_API_KEY dans .env pour un score précis basé sur Lighthouse.',
    });
  }

  // CrUX : données terrain, informatif pour l'instant (pas encore utilisé dans le score).
  const cruxData = await analyzeCrUX(data.url, auditId);
  if (cruxData?.hasData) {
    metrics.cruxHasData = true;
  }

  // Taille de page (indépendant de PSI, toujours vérifié)
  const pageBytes = data.html ? Buffer.byteLength(data.html, 'utf8') : 0;
  if (pageBytes > 3_000_000) {
    issues.push({
      code: 'SPEED_LARGE_PAGE',
      severity: 'major',
      title: 'Page HTML > 3MB',
      details: `Taille: ${Math.round(pageBytes / 1_000_000)}MB`,
    });
  }

  return { score, issues, metrics };
}

module.exports = { analyzePerformance };
