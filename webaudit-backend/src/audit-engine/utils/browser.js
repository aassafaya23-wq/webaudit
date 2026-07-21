/**
 * Browser Utility — Étape 4
 * Singleton Puppeteer + gestion de pages
 */

const puppeteer = require('puppeteer');
const logger = require('../../utils/logger');

let browserInstance = null;

/**
 * Récupérer ou créer le navigateur singleton
 */
async function getBrowser() {
  if (browserInstance) {
    return browserInstance;
  }

  try {
    browserInstance = await puppeteer.launch({
      headless: 'new',
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage', // Important pour VPS RAM limitée
        '--disable-gpu',
        '--no-first-run',
        '--no-default-browser-check',
      ],
    });

    logger.info('Puppeteer browser launched');
    return browserInstance;
  } catch (err) {
    logger.error('Failed to launch browser:', err);
    throw err;
  }
}

/**
 * Créer une page incognito (contexte isolé)
 * Note : createIncognitoBrowserContext a été renommé createBrowserContext
 * dans les versions récentes de Puppeteer (v22+).
 */
async function createPage() {
  const browser = await getBrowser();
  const context = typeof browser.createBrowserContext === 'function'
    ? await browser.createBrowserContext()
    : await browser.createIncognitoBrowserContext(); // compat anciennes versions
  const page = await context.newPage();

  // Configuration par défaut
  await page.setDefaultNavigationTimeout(60000); // 60s
  await page.setDefaultTimeout(60000);
  await page.setViewport({ width: 1440, height: 900 });
  await page.setUserAgent(
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
  );

  return { page, context };
}

/**
 * Fermer un contexte et sa page
 */
async function closePage(page, context) {
  if (page) {
    try {
      await page.close();
    } catch (err) {
      logger.warn('Error closing page:', err.message);
    }
  }
  if (context) {
    try {
      await context.close();
    } catch (err) {
      logger.warn('Error closing context:', err.message);
    }
  }
}

/**
 * Fermer le navigateur (cleanup graceful)
 */
async function closeBrowser() {
  if (browserInstance) {
    try {
      await browserInstance.close();
      browserInstance = null;
      logger.info('Browser closed');
    } catch (err) {
      logger.warn('Error closing browser:', err.message);
    }
  }
}

/**
 * Handler SIGTERM / SIGINT
 */
function setupCleanup() {
  process.on('SIGTERM', async () => {
    logger.info('SIGTERM received, closing browser...');
    await closeBrowser();
    process.exit(0);
  });

  process.on('SIGINT', async () => {
    logger.info('SIGINT received, closing browser...');
    await closeBrowser();
    process.exit(0);
  });
}

module.exports = {
  getBrowser,
  createPage,
  closePage,
  closeBrowser,
  setupCleanup,
};