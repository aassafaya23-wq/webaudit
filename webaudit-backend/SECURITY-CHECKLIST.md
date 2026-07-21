# Checklist de securite - WebAudit Pro v3

Ce document liste les controles de securite appliques et verifies sur le
projet, avec le fichier concerne et le statut reel (teste ou non).

## 1. Injection SQL

| Controle | Fichier | Statut |
|---|---|---|
| Toutes les requetes utilisent des prepared statements (pool.execute avec placeholders ?) | src/modules/*/*.model.js | Verifie manuellement |
| Aucune concatenation directe de variables utilisateur dans une requete SQL | src/modules/*/*.model.js | Verifie manuellement |
| LIMIT/OFFSET construits via Number()/parseInt() avant interpolation (jamais de valeur brute) | schedules.model.js, admin.model.js, notifications.model.js | Verifie manuellement |

## 2. SSRF (Server-Side Request Forgery)

| Controle | Fichier | Statut |
|---|---|---|
| Resolution DNS avant tout appel HTTP sortant | src/audit-engine/utils/url-validator.js | Teste (tests/integration/ssrf.test.js) |
| Blocage des IP privees (RFC 1918, loopback, link-local) | url-validator.js (isPrivateIP) | Teste : 127.0.0.1, 192.168.x, 10.x, 169.254.169.254 |
| Blocage apres redirection (pas seulement avant) | url-validator.js (validateUrl, verif finalUrl) | Teste (redirection vers IP privee) |
| Verification du statut HTTP reel avant d acceptation (pas juste status < 500) | projects.service.js, demo.service.js | Teste (404 refuse, 200 accepte) |

## 3. Authentification & Autorisation

| Controle | Fichier | Statut |
|---|---|---|
| Mots de passe haches avec bcrypt (cout 12) | auth.service.js | Teste (tests/unit/auth.service.test.js) |
| JWT access token courte duree (15 min) + refresh token (7 jours) | auth.service.js, jwt.util.js | Teste (auth.test.js) |
| Isolation stricte entre utilisateurs (un projet/audit prive n est jamais visible par un autre compte, 404 pas 403) | projects.service.js, audits.service.js | Teste (isolation dans projects.test.js et audits.test.js) |
| Un utilisateur ne peut pas se desactiver ou se supprimer lui-meme (admin) | admin.controller.js | Teste (admin.test.js) |
| Emails jetables bloques a l inscription | auth.service.js (disposable-email-domains) | Teste (auth.test.js : yopmail.com refuse) |
| Detection multi-comptes via fingerprint (signup_fp) | auth.service.js | Teste manuellement |

## 4. Rate limiting

| Controle | Fichier | Statut |
|---|---|---|
| Login : 5 tentatives / 15 min / IP | rateLimit.middleware.js (loginLimiter) | Teste (auth.test.js) |
| Inscription : 10 requetes / heure / IP | rateLimit.middleware.js (sensitiveLimiter) | Teste (auth.test.js) |
| Demo publique : 5 requetes / minute / IP | rateLimit.middleware.js (demoLimiter) | Code en place, non teste automatiquement |
| Quota demo compose fingerprint + IP (le premier seuil atteint bloque) | demo.service.js (checkDemoQuota) | Teste manuellement |

## 5. Resilience du worker

| Controle | Fichier | Statut |
|---|---|---|
| uncaughtException/unhandledRejection captures (le worker ne meurt jamais sur une erreur imprevue d une dependance) | audit.worker.js | Teste reellement : erreur Lighthouse PROTOCOL_TIMEOUT sur speedtest.net, worker reste vivant |
| Cleanup automatique des audits zombies (running depuis plus de 10 min) | audit.worker.js (cleanupZombies) | Teste reellement (log "Cleaned up N zombie audits") |
| Retry automatique (3 tentatives max) avant echec definitif | audit.worker.js (processAudit) | Code en place |

## 6. Headers HTTP & CORS

| Controle | Fichier | Statut |
|---|---|---|
| Helmet actif (CSP, X-Frame-Options, HSTS, X-Content-Type-Options) | app.js | Teste (curl -I confirme les headers) |
| CORS restreint a FRONTEND_URL uniquement | app.js | Code en place |
| Compression gzip activee (responses > 1KB) | app.js (compression middleware) | Teste (curl Content-Encoding: gzip sur /api-docs) |

## 7. Dependances

| Controle | Fichier | Statut |
|---|---|---|
| npm audit backend : 0 vulnerabilite | package.json | Teste (npm audit) |
| Angular mis a jour (18 vers 20, XSS corrigees) | webaudit-frontend/package.json | Teste (npm audit : 52 vulnerabilites dont 30 high vers 5 moderate) |
| bcrypt mis a jour (5.x vers 6.x, faille tar/node-pre-gyp corrigee) | package.json | Teste (hash existants restent compatibles) |
| Wappalyzer reel utilise (pas de regex maison) | technology.analyzer.js | Teste (detection reelle WordPress/MySQL/PHP) |

## 8. RGPD

| Controle | Fichier | Statut |
|---|---|---|
| Purge automatique des fingerprints (signup_fp, client_fp) apres 30 jours | scripts/purge-rgpd.js | Teste reellement (dry-run + purge reelle, verif NULL en base) |
| Suppression de compte en cascade (projets, audits, schedules, notifications) | ON DELETE CASCADE (migrations SQL) | Teste (auth.test.js : DELETE /me) |
| Mot de passe requis pour confirmer la suppression de compte | auth.controller.js | Teste (auth.test.js) |

## Points restant a faire (non couverts sur cet environnement Windows)

- Utilisateur Unix dedie non-root pour le worker (necessite un VPS Linux)
- sysctl kernel.unprivileged_userns_clone=1 pour sandbox Chrome sans --no-sandbox (necessite VPS Linux)
- Test reel de reboot VPS (PM2 startup) et restauration de backup MySQL (necessite VPS reel)
