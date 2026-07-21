#!/usr/bin/env bash
set -euo pipefail

NODE_MAJOR=22
DB_NAME="webaudit"
DB_USER="webaudit"
APP_DIR="/var/www/webaudit"

log() { echo -e "\n\033[1;34m==> $1\033[0m"; }

if [ "$EUID" -ne 0 ]; then
  echo "Ce script doit etre execute en root (sudo bash setup-vps.sh)." >&2
  exit 1
fi

log "Mise a jour du systeme"
apt-get update -y
apt-get upgrade -y

log "Installation des dependances systeme de base"
apt-get install -y curl wget git build-essential ca-certificates gnupg ufw

if ! command -v node >/dev/null 2>&1 || [ "$(node -v | grep -oP '(?<=v)\d+')" -lt "$NODE_MAJOR" ]; then
  log "Installation de Node.js ${NODE_MAJOR}.x"
  curl -fsSL "https://deb.nodesource.com/setup_${NODE_MAJOR}.x" | bash -
  apt-get install -y nodejs
else
  log "Node.js deja present ($(node -v)), on passe"
fi

if ! command -v mysql >/dev/null 2>&1; then
  log "Installation de MySQL 8"
  apt-get install -y mysql-server
  systemctl enable mysql
  systemctl start mysql
else
  log "MySQL deja present, on passe"
fi
log "Configuration de la base de donnees"
DB_PASSWORD="${DB_PASSWORD:-$(openssl rand -hex 24)}"
mysql --execute="
  CREATE DATABASE IF NOT EXISTS ${DB_NAME} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  CREATE USER IF NOT EXISTS '${DB_USER}'@'localhost' IDENTIFIED BY '${DB_PASSWORD}';
  GRANT ALL PRIVILEGES ON ${DB_NAME}.* TO '${DB_USER}'@'localhost';
  FLUSH PRIVILEGES;
"
echo "DB_PASSWORD generee : ${DB_PASSWORD}" > /root/webaudit-db-credentials.txt
chmod 600 /root/webaudit-db-credentials.txt
log "Identifiants DB sauvegardes dans /root/webaudit-db-credentials.txt"

if ! command -v nginx >/dev/null 2>&1; then
  log "Installation de Nginx"
  apt-get install -y nginx
  systemctl enable nginx
else
  log "Nginx deja present, on passe"
fi

if ! command -v certbot >/dev/null 2>&1; then
  log "Installation de Certbot"
  apt-get install -y certbot python3-certbot-nginx
else
  log "Certbot deja present, on passe"
fi

if ! command -v pm2 >/dev/null 2>&1; then
  log "Installation de PM2"
  npm install -g pm2
else
  log "PM2 deja present, on passe"
fi

log "Installation des dependances systeme pour Chrome headless (Puppeteer)"
apt-get install -y \
  libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 libxkbcommon0 \
  libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libgbm1 libasound2t64 \
  libpango-1.0-0 libpangocairo-1.0-0 fonts-liberation libu2f-udev

log "Configuration du pare-feu (SSH, HTTP, HTTPS uniquement)"
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw --force enable

log "Preparation du repertoire applicatif ${APP_DIR}"
mkdir -p "${APP_DIR}"
mkdir -p "${APP_DIR}/webaudit-backend/logs"

log "Installation systeme terminee."
echo ""
echo "Prochaines etapes manuelles :"
echo "  1. Deployer le code applicatif dans ${APP_DIR}"
echo "  2. cd ${APP_DIR}/webaudit-backend && npm ci --omit=dev"
echo "  3. npx puppeteer browsers install chrome"
echo "  4. Copier .env.example vers .env et renseigner les valeurs"
echo "  5. npm run migrate"
echo "  6. pm2 start ecosystem.config.js && pm2 save && pm2 startup"
echo "  7. Configurer Nginx puis certbot --nginx -d votre-domaine.com"
echo ""
