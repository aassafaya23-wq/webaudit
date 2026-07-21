#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${SCRIPT_DIR}/.."

echo "[$(date)] Mise a jour des empreintes wappalyzer et de la base retire.js..."

npm update wappalyzer retire

echo "[$(date)] Verification post-mise-a-jour (syntaxe, chargement des fingerprints)..."
node -e "
const { analyzeTechnology } = require('./src/audit-engine/analyzers/technology.analyzer.js');
console.log('technology.analyzer.js charge sans erreur apres mise a jour.');
"

echo "[$(date)] Termine."
