/**
 * Technology / Stack Analyzer — Etape 9 (corrige)
 * Detection REELLE via Wappalyzer (derniere version fonctionnelle avant la
 * fermeture du projet open-source, npm "wappalyzer@6.10.66" - voir
 * package.json). Les fingerprints (technologies/*.json, ~3900 signatures)
 * sont charges une seule fois au demarrage du process (pas a chaque audit),
 * puis Wappalyzer.analyze() tourne sur le HTML/headers deja collectes par
 * collector.js - aucune requete HTTP supplementaire.
 */
const fs = require('fs');
const path = require('path');
const logger = require('../../utils/logger');

let Wappalyzer = null;
let loadError = null;

function loadWappalyzer() {
  if (Wappalyzer || loadError) return;

  try {
    Wappalyzer = require('wappalyzer/wappalyzer.js');
    const wappalyzerDir = path.join(require.resolve('wappalyzer/package.json'), '..');
    const techDir = path.join(wappalyzerDir, 'technologies');
    const files = fs.readdirSync(techDir).filter((f) => f.endsWith('.json'));

    let allTechnologies = {};
    for (const file of files) {
      const data = JSON.parse(fs.readFileSync(path.join(techDir, file), 'utf8'));
      allTechnologies = { ...allTechnologies, ...data };
    }
    Wappalyzer.setTechnologies(allTechnologies);

    const categoriesData = JSON.parse(fs.readFileSync(path.join(wappalyzerDir, 'categories.json'), 'utf8'));
    Wappalyzer.setCategories(categoriesData);

    logger.info(`[technology] Wappalyzer charge (${Wappalyzer.technologies.length} technologies)`);
  } catch (err) {
    loadError = err;
    logger.error(`[technology] Echec chargement Wappalyzer: ${err.message}`);
  }
}

const EOL_SERVER_PATTERNS = [
  [/apache\/2\.2/i, 'Apache 2.2 (EOL depuis 2017)'],
  [/nginx\/1\.1[0-8]\./i, 'Nginx < 1.19 (ancien)'],
  [/php\/5\./i, 'PHP 5.x (EOL depuis 2019)'],
  [/php\/7\.[0-3]\./i, 'PHP 7.0-7.3 (EOL)'],
];

function toWappalyzerHeaders(headers) {
  const result = {};
  for (const [key, value] of Object.entries(headers || {})) {
    result[key.toLowerCase()] = Array.isArray(value) ? value : [String(value)];
  }
  return result;
}

async function analyzeTechnology(data, auditId) {
  logger.info(`[Audit ${auditId}] Analyzing technology stack (Wappalyzer)...`);

  loadWappalyzer();

  const issues = [];
  const detected = [];
  const html = data.html || '';
  const rawHeaders = (data.headers && data.headers.headers) || {};
  const serverHeader = rawHeaders['server'] || '';
  const poweredBy = rawHeaders['x-powered-by'] || '';

  if (Wappalyzer) {
    try {
      const items = {
        url: { value: data.url, name: data.url },
        html,
        headers: toWappalyzerHeaders(rawHeaders),
      };

      const detections = Wappalyzer.analyze(items);
      const resolved = Wappalyzer.resolve(detections);

      for (const tech of resolved) {
        detected.push(tech.version ? `${tech.name} ${tech.version}` : tech.name);
      }
    } catch (err) {
      logger.warn(`[Audit ${auditId}] Wappalyzer analyze() error: ${err.message}`);
      issues.push({
        code: 'STACK_DETECTION_ERROR',
        severity: 'info',
        title: 'Detection de technologies indisponible pour cet audit',
      });
    }
  } else {
    issues.push({
      code: 'STACK_DETECTION_UNAVAILABLE',
      severity: 'info',
      title: 'Module de detection de technologies non charge',
    });
  }

  for (const [regex, label] of EOL_SERVER_PATTERNS) {
    if (regex.test(serverHeader) || regex.test(poweredBy)) {
      issues.push({
        code: 'STACK_EOL_VERSION',
        severity: 'major',
        title: `Version potentiellement obsolete detectee : ${label}`,
        details: serverHeader || poweredBy,
      });
    }
  }

  if (/\/[\d.]+/.test(serverHeader)) {
    issues.push({
      code: 'STACK_SERVER_VERSION_EXPOSED',
      severity: 'minor',
      title: `Version du serveur exposee dans le header Server: ${serverHeader}`,
    });
  }

  if (detected.length === 0) {
    issues.push({
      code: 'STACK_NO_FRAMEWORK',
      severity: 'info',
      title: 'Aucune technologie detectee par Wappalyzer (site probablement custom ou minimaliste)',
    });
  }

  const score = Math.max(20, 100 - issues.filter((i) => i.severity !== 'info').length * 12);

  return { score, issues, detected };
}

module.exports = { analyzeTechnology };