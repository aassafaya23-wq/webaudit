

# WebAudit Pro v3 — Backend

API d'audit de sites web sur 7 categories (securite, vitesse, SEO, contenu,
GEO, design, stack technique). Express + MySQL 8 (SQL natif, sans ORM),
file d'attente native MySQL (pas de Redis/BullMQ), worker Puppeteer/Lighthouse
separe, notation IA via Gemini avec repli statique.

## Stack

- **Runtime** : Node.js 22 LTS
- **Framework** : Express.js
- **Base de donnees** : MySQL 8 (`mysql2/promise`, prepared statements — pas d'ORM)
- **Analyse** : Puppeteer, Lighthouse, axe-core, Cheerio, Wappalyzer, retire.js
- **IA** : Google Gemini (repli OpenRouter puis base statique)
- **Process manager (prod)** : PM2

## Prerequis

- Node.js >= 22
- MySQL 8 (ou MariaDB — voir note ci-dessous) demarre et accessible
- Chrome/Chromium pour Puppeteer : `npx puppeteer browsers install chrome`
- Un compte Google Cloud pour la cle PageSpeed Insights (gratuit)
- Un compte Google AI Studio pour la cle Gemini (gratuit)

> **Note MariaDB** : le projet a ete developpe et teste aussi bien sur MySQL 8
> que sur MariaDB (XAMPP en local). Sur MariaDB, `JSON` est un simple alias de
> `LONGTEXT` (pas un vrai type) — le `typeCast` de `src/config/database.js` en
> tient compte en se basant sur le nom de colonne plutot que sur le type
> renvoye par le driver. Ne pas modifier ce comportement sans re-tester sur
> les deux moteurs.

## Installation

```bash
npm install
cp .env.example .env
```

Editer `.env` et renseigner au minimum :

| Variable | Description |
|---|---|
| `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Connexion MySQL |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Chaines aleatoires >= 64 caracteres |
| `GOOGLE_PSI_API_KEY` | Voir section PageSpeed ci-dessous |
| `GEMINI_API_KEY` | Voir section Gemini ci-dessous |
| `SMTP_*` | Mailtrap en dev (gratuit), SMTP propre en prod |

### Obtenir la cle PageSpeed Insights

1. console.cloud.google.com -> creer/choisir un projet
2. Rechercher "PageSpeed Insights API" -> Enable
3. APIs & Services -> Credentials -> Create Credentials -> API key
4. Copier la cle dans `GOOGLE_PSI_API_KEY` (gratuit, 25000 requetes/jour)

### Obtenir la cle Gemini

1. aistudio.google.com/apikey
2. Creer une cle API (utiliser un projet Google Cloud distinct de celui du
   PageSpeed Insights)
3. Copier dans `GEMINI_API_KEY`. Modele configurable via `GEMINI_MODEL`
   (defaut : gemini-flash-lite-latest)

### Base de donnees

```bash
npm run migrate
npm run seed
```

Identifiants de test crees par le seeder :
- admin@webaudit.local / Password123! (role admin)
- user@webaudit.local / Password123! (role user)
## Demarrage

Trois process separes sont necessaires en developpement :

```bash
# Terminal 1 — API
npm run dev

# Terminal 2 — Worker (traite la file d'audits)
node src/queue/audit.worker.js
```

Verifier que l'API repond :
```bash
curl http://localhost:3000/api/v1/health
```

Documentation interactive de l'API : http://localhost:3000/api-docs

## Tests

```bash
npx jest tests/unit
npx jest tests/integration/
npx jest --runInBand tests/integration/audits.test.js --testTimeout=150000
```

`npm test` (sans argument) execute toute la suite (unitaires + integration
+ charge), ce qui necessite MySQL demarre et prend plusieurs minutes.

### Couverture de code

```bash
npx jest --runInBand --testTimeout=100000 tests/integration/coverage-audit-engine.test.js tests/integration/ssrf.test.js tests/unit/ --coverage --collectCoverageFrom="src/audit-engine/**/*.js" --collectCoverageFrom="!src/audit-engine/utils/browser.js"
```

## Lint & formatage

```bash
npm run lint
npm run format
```

## Production (PM2)

```bash
npm install -g pm2
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

Commandes PM2 utiles :
```bash
pm2 logs
pm2 monit
pm2 reload ecosystem.config.js
pm2 restart webaudit-worker
```

## Exploitation

```bash
node scripts/purge-rgpd.js --dry-run
node scripts/purge-rgpd.js
bash scripts/backup-db.sh
```

## Points d'attention connus

- SSRF : url-validator.js resout le DNS et verifie l'IP avant ET apres
  chaque redirection HTTP.
- Quota Gemini : free tier ~10 requetes/minute, quota journalier
  revisable sans preavis. Repli OpenRouter puis base statique garantit
  qu'un audit n'echoue jamais faute de quota IA.
- Puppeteer : le worker nettoie les instances zombies au demarrage et
  toutes les 5 minutes.
- MariaDB vs MySQL 8 : voir note en haut de ce document.