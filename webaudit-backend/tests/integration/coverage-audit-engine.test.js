require('dotenv').config();
const { runAudit } = require('../../src/audit-engine');

const COVERAGE_TIMEOUT = 90000;

describe('Couverture audit-engine (appel direct, sans worker separe)', () => {
  test(
    'example.com - site minimal',
    async () => {
      const result = await runAudit('https://example.com', 'cov-1', () => {});
      expect(result.globalScore).toEqual(expect.any(Number));
      expect(Object.keys(result.categoryScores)).toEqual(
        expect.arrayContaining(['security', 'speed', 'seo', 'content', 'geo', 'design', 'stack'])
      );
    },
    COVERAGE_TIMEOUT
  );

  test(
    'wordpress.org - site riche',
    async () => {
      const result = await runAudit('https://wordpress.org', 'cov-2', () => {});
      expect(result.globalScore).toEqual(expect.any(Number));
      expect(result.issues.length).toBeGreaterThan(0);
    },
    COVERAGE_TIMEOUT
  );

  test(
    'URL invalide declenche le chemin erreur',
    async () => {
      await expect(runAudit('ftp://example.com', 'cov-3', () => {})).rejects.toThrow();
    },
    COVERAGE_TIMEOUT
  );
});