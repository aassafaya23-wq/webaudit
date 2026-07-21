const logger = require('../../utils/logger');
const { parseHtml } = require('../utils/collector');

async function analyzeSEO(data, auditId) {
  logger.info(`[Audit ${auditId}] Analyzing SEO...`);
  
  if (!data.html) {
    return { score: 30, issues: [{ code: 'SEO_PARSE_ERROR', severity: 'critical' }] };
  }

  const $ = parseHtml(data.html);
  const issues = [];

  // Title
  const title = $('title').text();
  if (!title) {
    issues.push({ code: 'SEO_MISSING_TITLE', severity: 'critical', title: 'Missing <title>' });
  } else if (title.length < 30) {
    issues.push({ code: 'SEO_SHORT_TITLE', severity: 'major', title: 'Title too short (< 30 chars)' });
  } else if (title.length > 60) {
    issues.push({ code: 'SEO_LONG_TITLE', severity: 'minor', title: 'Title too long (> 60 chars)' });
  }

  // Meta description
  const metaDesc = $('meta[name="description"]').attr('content');
  if (!metaDesc) {
    issues.push({ code: 'SEO_MISSING_META_DESC', severity: 'critical', title: 'Missing meta description' });
  } else if (metaDesc.length < 120) {
    issues.push({ code: 'SEO_SHORT_META_DESC', severity: 'minor', title: 'Meta description too short' });
  } else if (metaDesc.length > 160) {
    issues.push({ code: 'SEO_LONG_META_DESC', severity: 'minor', title: 'Meta description too long' });
  }

  // H1
  const h1Count = $('h1').length;
  if (h1Count === 0) {
    issues.push({ code: 'SEO_MISSING_H1', severity: 'critical', title: 'Missing <h1>' });
  } else if (h1Count > 1) {
    issues.push({ code: 'SEO_MULTIPLE_H1', severity: 'major', title: `Multiple H1 (${h1Count})` });
  }

  // Heading hierarchy
  let prevLevel = 0;
  let hierarchyBroken = false;
  $('h1, h2, h3, h4, h5, h6').each(function (i, el) {
    const level = parseInt(el.name[1]);
    if (prevLevel > 0 && level - prevLevel > 1) {
      hierarchyBroken = true;
    }
    prevLevel = level;
  });
  if (hierarchyBroken) {
    issues.push({ code: 'SEO_INVALID_HEADING_HIERARCHY', severity: 'minor', title: 'Heading hierarchy broken' });
  }

  // Images without alt
  const imagesWithoutAlt = $('img:not([alt])').length;
  if (imagesWithoutAlt > 0) {
    issues.push({ code: 'SEO_MISSING_ALT', severity: 'minor', title: `${imagesWithoutAlt} images missing alt` });
  }

  // Canonical
  if (!$('link[rel="canonical"]').attr('href')) {
    issues.push({ code: 'SEO_MISSING_CANONICAL', severity: 'major', title: 'Missing canonical link' });
  }

  // Robots.txt
  if (!data.robotsTxt) {
    issues.push({ code: 'SEO_MISSING_ROBOTS', severity: 'major', title: 'Missing robots.txt' });
  }

  // Sitemap
  if (!data.sitemapXml) {
    issues.push({ code: 'SEO_MISSING_SITEMAP', severity: 'major', title: 'Missing sitemap.xml' });
  }

  // Lang attribute
  if (!$('html').attr('lang')) {
    issues.push({ code: 'SEO_MISSING_LANG', severity: 'minor', title: 'Missing lang attribute' });
  }

  return { score: Math.max(20, 100 - issues.length * 5), issues };
}

module.exports = { analyzeSEO };
