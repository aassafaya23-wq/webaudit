/**
 * Poids des 7 catégories du score global (BF-09).
 * Le service de score (étape 4) gère un ensemble dynamique :
 * tant qu'une catégorie est absente, son poids est redistribué.
 */
const CATEGORY_WEIGHTS = {
  security: 20,
  speed: 20,
  seo: 15,
  content: 15,
  geo: 10,
  design: 10,
  stack: 10,
};

const SEVERITIES = ['critical', 'major', 'minor', 'info'];

const AUDIT_STATUS = ['pending', 'running', 'completed', 'failed'];
const TRIGGER_TYPES = ['manual', 'scheduled', 'demo'];

module.exports = { CATEGORY_WEIGHTS, SEVERITIES, AUDIT_STATUS, TRIGGER_TYPES };
