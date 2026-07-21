const logger = require('../../utils/logger');
const { parseHtml } = require('../utils/collector');
const crypto = require('crypto');

/**
 * Content Analyzer — Lisibilité, structure, duplicatas
 */
async function analyzeContent(data, auditId) {
  logger.info(`[Audit ${auditId}] Analyzing content...`);

  const issues = [];
  const $ = parseHtml(data.html);

  // 1. Word count
  const mainContent = $('main, article, .content, [role="main"]').text() || $('body').text();
  const wordCount = mainContent.trim().split(/\s+/).length;

  if (wordCount < 300) {
    issues.push({
      code: 'CONTENT_THIN',
      severity: 'major',
      title: `Thin content (${wordCount} words)`,
    });
  } else if (wordCount < 500) {
    issues.push({
      code: 'CONTENT_SHORT',
      severity: 'minor',
      title: `Short content (${wordCount} words)`,
    });
  }

  // 2. Readability (simple formula)
  const sentences = mainContent.split(/[.!?]+/).length;
  const avgWordsPerSentence = wordCount / sentences;
  
  if (avgWordsPerSentence > 20) {
    issues.push({
      code: 'CONTENT_POOR_READABILITY',
      severity: 'minor',
      title: 'Long sentences (hard to read)',
    });
  }

  // 3. Heading structure
  const h2Count = $('h2').length;
  if (wordCount > 500 && h2Count === 0) {
    issues.push({
      code: 'CONTENT_MISSING_STRUCTURE',
      severity: 'minor',
      title: 'No H2 subheadings for long content',
    });
  }

  // 4. Images without context
  const imagesWithoutContext = $('img').filter((_, el) => {
    const alt = $(el).attr('alt');
    const figcaption = $(el).parent('figure').find('figcaption').length;
    return !alt && !figcaption;
  }).length;

  if (imagesWithoutContext > 0) {
    issues.push({
      code: 'CONTENT_IMAGES_NO_CONTEXT',
      severity: 'minor',
      title: `${imagesWithoutContext} images without alt or caption`,
    });
  }

  // 5. Duplicate paragraphs (détection simple)
  const paragraphs = [];
  const hashes = new Set();
  let duplicates = 0;

  $('p').each((_, el) => {
    const text = $(el).text().trim();
    const hash = crypto.createHash('sha256').update(text).digest('hex');
    
    if (hashes.has(hash)) {
      duplicates++;
    }
    hashes.add(hash);
  });

  if (duplicates > 0) {
    issues.push({
      code: 'CONTENT_DUPLICATE_PARAGRAPHS',
      severity: 'minor',
      title: `${duplicates} duplicate paragraphs detected`,
    });
  }

  return {
    score: Math.max(20, 100 - issues.length * 5),
    issues,
    metrics: { wordCount, sentences, avgWordsPerSentence },
  };
}

module.exports = { analyzeContent };
