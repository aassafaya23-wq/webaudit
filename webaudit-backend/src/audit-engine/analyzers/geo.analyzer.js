const logger = require('../../utils/logger');
const { parseHtml } = require('../utils/collector');
const axios = require('axios');

/**
 * GEO Analyzer — Generative Engine Optimization ⭐
 * Spécifiquement pour que le site soit bien compris par les LLMs et agents IA
 */
async function analyzeGEO(data, auditId) {
  logger.info(`[Audit ${auditId}] Analyzing GEO (Generative Engine Optimization)...`);

  const issues = [];
  const $ = parseHtml(data.html);

  // 1. AI Bots rules (robots.txt)
  if (data.robotsTxt) {
    const aiBotsBlocked = ['GPTBot', 'ClaudeBot', 'PerplexityBot', 'Google-Extended', 'CCBot'].some(
      (bot) => data.robotsTxt.includes(`User-agent: ${bot}`) && data.robotsTxt.includes('Disallow: /')
    );
    
    if (aiBotsBlocked) {
      issues.push({
        code: 'GEO_AI_BOTS_BLOCKED',
        severity: 'info',
        title: 'AI bots blocked in robots.txt',
      });
    }
  }

  // 2. llms.txt (optionnel mais bon pour GEO)
  try {
    await axios.head(new URL('/llms.txt', data.url).href, { timeout: 5000 });
  } catch {
    issues.push({
      code: 'GEO_NO_LLMS_TXT',
      severity: 'minor',
      title: 'Missing llms.txt (AI training guide)',
    });
  }

  // 3. Schema.org structured data
  const schemaScripts = $('script[type="application/ld+json"]');
  if (schemaScripts.length === 0) {
    issues.push({
      code: 'GEO_NO_STRUCTURED_DATA',
      severity: 'minor',
      title: 'No JSON-LD schema found',
    });
  }

  // 4. Semantic HTML
  const hasSemanticTags = $('article, section, nav, main, aside').length > 0;
  if (!hasSemanticTags) {
    issues.push({
      code: 'GEO_NO_SEMANTIC_HTML',
      severity: 'minor',
      title: 'Missing semantic HTML tags',
    });
  }

  // 5. Content length (thin content bad for AI)
  const mainContent = $('main, article, .content, [role="main"]').text() || $('body').text();
  const wordCount = mainContent.trim().split(/\s+/).length;

  if (wordCount < 300) {
    issues.push({
      code: 'GEO_THIN_CONTENT',
      severity: 'major',
      title: `Thin content (${wordCount} words, < 300 threshold)`,
    });
  }

  // 6. Paragraph length (long paragraphs = harder for AI)
  const paragraphs = $('p');
  paragraphs.each((_, el) => {
    const text = $(el).text();
    if (text.length > 1000) {
      issues.push({
        code: 'GEO_LONG_PARAGRAPHS',
        severity: 'info',
        title: 'Very long paragraph (> 1000 chars)',
      });
      return false; // Arrêter après 1 seule détection
    }
  });

  // 7. hreflang (international)
  if (!$('link[rel="alternate"][hreflang]').length) {
    // hreflang n'est pas critique si site monolangue, donc info only
  }

  // 8. Lang attribute
  if (!$('html').attr('lang')) {
    issues.push({
      code: 'GEO_MISSING_LANG',
      severity: 'minor',
      title: 'Missing lang attribute on <html>',
    });
  }

  return {
    score: Math.max(20, 100 - issues.filter(i => i.severity !== 'info').length * 5),
    issues,
  };
}

module.exports = { analyzeGEO };
