/**
 * eslint.config.js
 * Flat config (ESLint 9+). Remplace .eslintrc.json (plus lu automatiquement
 * depuis eslint@9 -- bug corrige : npm run lint plantait avec
 * "couldn't find an eslint.config.js file").
 */
const globals = require('globals');

module.exports = [
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'commonjs',
      globals: {
        ...globals.node,
        ...globals.es2022,
      },
    },
    rules: {
      'no-console': 'off',
      'no-unused-vars': ['warn', { argsIgnorePattern: 'next' }],
    },
  },
  {
    files: ['tests/**/*.js'],
    languageOptions: {
      globals: {
        ...globals.jest,
      },
    },
  },
  {
    ignores: ['node_modules/**', 'dist/**', 'coverage/**'],
  },
];