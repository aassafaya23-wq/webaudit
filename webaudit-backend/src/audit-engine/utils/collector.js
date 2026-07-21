/**
 * Data Collector — Étape 4
 * Une seule visite au site, données réutilisées par tous les analyzers
 */

const axios = require('axios');
const cheerio = require('cheerio');
const { createPage, closePage, getBrowser } = require('./browser');
const logger = require('../../utils/logger');

/**
 * Collecter toutes les données du site en une seule visite
 * @param {string} url - URL du site
 * @param {number} auditId - ID de l'audit (pour logging)
 * @returns {Promise<Object>} Données collectées
 */
async function collectAuditData(url, auditId) {
  logger.info(`[Audit ${auditId}] Starting data collection for ${url}`);

  const data = {
    url,
    html: null,
    headers: {},
    robotsTxt: null,
    sitemapXml: null,
    screenshots: {
      desktop: null, // base64
      mobile: null,  // base64
    },
    // Étape 4/9 — rempli via Lighthouse (partiel) + axe-core + console,
    // consommé par design.analyzer.js. null si l'un des deux a échoué.
    designAudit: {
      lighthouse: null,
      axeViolations: null,
      consoleErrors: [],
    },
    error: null,
  };

  const { page, context } = await createPage();

  // Capter les erreurs console dès maintenant (avant la navigation), pour
  // le score design (issue DESIGN_CONSOLE_ERRORS).
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      data.designAudit.consoleErrors.push(msg.text().slice(0, 300));
    }
  });
  page.on('pageerror', (err) => {
    data.designAudit.consoleErrors.push(err.message.slice(0, 300));
  });

  try {
    // 1. Récupérer le HTML avec networkidle2
    logger.info(`[Audit ${auditId}] Fetching HTML...`);
    const response = await page.goto(url, { waitUntil: 'networkidle2' });

    if (!response || response.status() >= 400) {
      throw new Error(`Page returned status ${response?.status() || 'unknown'}`);
    }

    data.html = await page.content();

    // 2. Screenshots (desktop + mobile)
    logger.info(`[Audit ${auditId}] Taking screenshots...`);

    // Desktop
    await page.setViewport({ width: 1440, height: 900 });
    data.screenshots.desktop = await page.screenshot({ encoding: 'base64' });

    // Mobile
    await page.setViewport({ width: 375, height: 667 });
    data.screenshots.mobile = await page.screenshot({ encoding: 'base64' });

    // Revenir en desktop pour l'analyse design (axe-core + Lighthouse)
    await page.setViewport({ width: 1440, height: 900 });

    // 2b. axe-core (WCAG 2.1 : contrastes, labels, ARIA, lang)
    logger.info(`[Audit ${auditId}] Running axe-core...`);
    try {
      const { AxePuppeteer } = require('@axe-core/puppeteer');
      const axeResults = await new AxePuppeteer(page).analyze();
      data.designAudit.axeViolations = axeResults.violations.map((v) => ({
        id: v.id,
        impact: v.impact, // 'minor' | 'moderate' | 'serious' | 'critical'
        description: v.description,
        nodesCount: v.nodes.length,
      }));
    } catch (err) {
      logger.warn(`[Audit ${auditId}] axe-core failed: ${err.message}`);
      data.designAudit.axeViolations = null; // design.analyzer.js gère le null (règles Cheerio seules)
    }

    // 2c. Lighthouse partiel (accessibility + best-practices), sur la page déjà ouverte
    logger.info(`[Audit ${auditId}] Running Lighthouse (partial)...`);
    try {
      const lighthouse = (await import('lighthouse')).default;
      const result = await lighthouse(
        url,
        { onlyCategories: ['accessibility', 'best-practices'], output: 'json' },
        undefined,
        page
      );
      data.designAudit.lighthouse = {
        accessibility: Math.round((result?.lhr?.categories?.accessibility?.score || 0) * 100),
        bestPractices: Math.round((result?.lhr?.categories?.['best-practices']?.score || 0) * 100),
      };
    } catch (err) {
      logger.warn(`[Audit ${auditId}] Lighthouse failed: ${err.message}`);
      data.designAudit.lighthouse = null; // design.analyzer.js gère le null
    }

    // 3. Headers HTTP (HEAD request)
    logger.info(`[Audit ${auditId}] Fetching headers...`);
    try {
      const headResponse = await axios.head(url, { timeout: 10000 });
      data.headers = {
        status: headResponse.status,
        headers: headResponse.headers,
      };
    } catch (err) {
      logger.warn(`[Audit ${auditId}] HEAD request failed:`, err.message);
    }

    // 4. Robots.txt
    logger.info(`[Audit ${auditId}] Fetching robots.txt...`);
    try {
      const robotsResponse = await axios.get(new URL('/robots.txt', url).href, {
        timeout: 5000,
      });
      data.robotsTxt = robotsResponse.data;
    } catch (err) {
      logger.debug(`[Audit ${auditId}] robots.txt not found:`, err.message);
    }

    // 5. Sitemap.xml
    logger.info(`[Audit ${auditId}] Fetching sitemap...`);
    try {
      const sitemapResponse = await axios.get(new URL('/sitemap.xml', url).href, {
        timeout: 5000,
      });
      data.sitemapXml = sitemapResponse.data;
    } catch (err) {
      logger.debug(`[Audit ${auditId}] sitemap.xml not found:`, err.message);
    }

    logger.info(`[Audit ${auditId}] Data collection completed`);
    return data;
  } catch (err) {
    logger.error(`[Audit ${auditId}] Collection error:`, err.message);
    data.error = err.message;
    return data;
  } finally {
    await closePage(page, context);
  }
}

/**
 * Parser HTML avec Cheerio
 * @param {string} html - Contenu HTML brut
 * @returns {Object} Document Cheerio
 */
function parseHtml(html) {
  try {
    return cheerio.load(html);
  } catch (err) {
    logger.error('HTML parsing error:', err.message);
    return cheerio.load('');
  }
}

module.exports = {
  collectAuditData,
  parseHtml,
};