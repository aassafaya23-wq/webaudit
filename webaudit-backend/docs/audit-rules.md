# Regles d audit - WebAudit Pro v3

Ce document liste les codes d issue generes par chaque analyzer, avec leur
signification et le fichier source qui les produit.

## Security (poids 20%)

| Code | Severite | Signification |
|---|---|---|
| SEC_NO_HTTPS | critical | Le site n utilise pas HTTPS |
| SEC_NO_HSTS | major | En-tete Strict-Transport-Security absent |
| SEC_NO_CSP | major | En-tete Content-Security-Policy absent |
| SEC_NO_XFRAME | major | En-tete X-Frame-Options absent (risque de clickjacking) |
| SEC_NO_XTYPE | major | En-tete X-Content-Type-Options absent |
| SEC_NO_REFERRER | major | En-tete Referrer-Policy absent |
| SEC_SERVER_VERSION_EXPOSED | minor | Le header Server expose la version exacte du logiciel |
| SEC_CERT_EXPIRED | critical | Certificat SSL/TLS deja expire |
| SEC_CERT_EXPIRING | major | Certificat SSL/TLS expire dans moins de 30 jours |

Fichier source : src/audit-engine/analyzers/security.analyzer.js

## Speed (poids 20%)

| Code | Severite | Signification |
|---|---|---|
| SPEED_SLOW_LCP | major | Largest Contentful Paint superieur a 2.5s |
| SPEED_HIGH_CLS | major | Cumulative Layout Shift superieur au seuil (instabilite visuelle) |
| SPEED_SLOW_TTFB | minor | Time To First Byte lent (serveur lent a repondre) |
| SPEED_PSI_NOT_CONFIGURED | info | Cle GOOGLE_PSI_API_KEY absente, estimation basee sur le poids de la page uniquement |

Fichier source : src/audit-engine/analyzers/performance.analyzer.js (Google PageSpeed Insights API)

## SEO (poids 15%)

| Code | Severite | Signification |
|---|---|---|
| SEO_MISSING_TITLE | critical | Balise title absente |
| SEO_SHORT_TITLE | major | Titre trop court (moins de 30 caracteres) |
| SEO_MISSING_META_DESC | critical | Meta description absente |
| SEO_MISSING_CANONICAL | major | Lien canonical absent (risque de contenu duplique) |
| SEO_MISSING_ROBOTS | major | Fichier robots.txt absent |
| SEO_MISSING_SITEMAP | major | Fichier sitemap.xml absent |
| SEO_BROKEN_LINK | major | Lien casse detecte sur la page |

Fichier source : src/audit-engine/analyzers/seo.analyzer.js (Cheerio)

## Content (poids 15%)

| Code | Severite | Signification |
|---|---|---|
| CONTENT_THIN | major | Contenu trop mince (moins de 300 mots) |
| CONTENT_LOW_READABILITY | minor | Score de lisibilite faible (texte difficile a lire) |
| CONTENT_MISSING_H1 | major | Balise H1 absente |
| CONTENT_MULTIPLE_H1 | minor | Plusieurs balises H1 (structure de titres incorrecte) |

Fichier source : src/audit-engine/analyzers/content.analyzer.js (Cheerio + text-readability) et src/services/ai.service.js (Gemini, analyse qualitative complementaire)

## GEO - Generative Engine Optimization (poids 10%)

| Code | Severite | Signification |
|---|---|---|
| GEO_NO_LLMS_TXT | minor | Fichier llms.txt absent (guide pour les IA d entrainement) |
| GEO_NO_STRUCTURED_DATA | minor | Aucun schema JSON-LD trouve |
| GEO_NO_SEMANTIC_HTML | minor | Balises HTML semantiques absentes (article, section, nav) |
| GEO_THIN_CONTENT | major | Contenu trop mince pour etre cite par une IA generative |

Fichier source : src/audit-engine/analyzers/geo.analyzer.js (Cheerio)

## Design (poids 10%)

| Code | Severite | Signification |
|---|---|---|
| DESIGN_NO_VIEWPORT | critical | Balise meta viewport absente (site non responsive) |
| DESIGN_AXE_* | variable | Violation WCAG detectee par axe-core (le suffixe correspond a la regle axe-core precise) |
| DESIGN_LIGHTHOUSE_LOW_A11Y | major | Score accessibilite Lighthouse inferieur a 90 |

Fichier source : src/audit-engine/analyzers/design.analyzer.js (Puppeteer + Lighthouse + axe-core)

## Stack technique (poids 10%)

| Code | Severite | Signification |
|---|---|---|
| STACK_EOL_VERSION | major | Version de serveur en fin de vie detectee (Apache 2.2, PHP 5.x, etc.) |
| STACK_SERVER_VERSION_EXPOSED | minor | Version exacte du serveur exposee dans le header |
| STACK_NO_FRAMEWORK | info | Aucune technologie detectee par Wappalyzer |
| STACK_DETECTION_UNAVAILABLE | info | Module Wappalyzer non charge |

Fichier source : src/audit-engine/analyzers/technology.analyzer.js (Wappalyzer, 3406 signatures)

## Ponderation globale

Le score global est calcule par redistribution proportionnelle des poids sur
les categories disponibles (voir src/audit-engine/services/score.service.js,
fonction calculateGlobalScore). Poids par defaut : security 20%, speed 20%,
seo 15%, content 15%, geo 10%, design 10%, stack 10%.
