#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ENV_FILE="${SCRIPT_DIR}/../.env"

if [ ! -f "$ENV_FILE" ]; then
  echo "Fichier .env introuvable : ${ENV_FILE}" >&2
  exit 1
fi

export $(grep -E '^(DB_NAME|DB_USER|DB_PASSWORD|DB_HOST)=' "$ENV_FILE" | xargs)

BACKUP_DIR="${SCRIPT_DIR}/../backups"
RETENTION_DAYS=14
TIMESTAMP=$(date +%Y%m%d-%H%M%S)
BACKUP_FILE="${BACKUP_DIR}/webaudit-${TIMESTAMP}.sql.gz"

mkdir -p "$BACKUP_DIR"

echo "[$(date)] Demarrage de la sauvegarde de ${DB_NAME}..."

mysqldump \
  --host="${DB_HOST:-localhost}" \
  --user="${DB_USER}" \
  --password="${DB_PASSWORD}" \
  --single-transaction \
  --routines \
  --triggers \
  --no-tablespaces \
  "${DB_NAME}" | gzip > "${BACKUP_FILE}"

if [ -s "${BACKUP_FILE}" ]; then
  echo "[$(date)] Sauvegarde reussie : ${BACKUP_FILE}"
else
  echo "[$(date)] ERREUR : fichier de sauvegarde vide" >&2
  rm -f "${BACKUP_FILE}"
  exit 1
fi

echo "[$(date)] Nettoyage des sauvegardes de plus de ${RETENTION_DAYS} jours..."
find "${BACKUP_DIR}" -name "webaudit-*.sql.gz" -mtime "+${RETENTION_DAYS}" -delete

echo "[$(date)] Termine."