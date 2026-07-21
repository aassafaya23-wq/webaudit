# WebAudit Pro v3 Ã¢â‚¬â€ Frontend

Interface Angular du produit d'audit de sites web sur 7 categories.
Standalone components, signals, Tailwind CSS.

## Stack

- **Framework** : Angular 20 (standalone components, signals)
- **Style** : Tailwind CSS
- **Graphiques** : Chart.js (ng2-charts)
- **Fingerprint anti-abus** : ThumbmarkJS (demo publique)

## Prerequis

- Node.js >= 22
- L'API backend demarree sur http://localhost:3000 (voir ../webaudit-backend/README.md)

## Installation

```bash
npm install
npm start
```

L'URL de l'API est configuree dans src/environments/environment.development.ts
(dev) et src/environments/environment.ts (production).

## Build de production

```bash
npx ng build --configuration production
```

Le resultat est genere dans dist/webaudit-frontend/browser/ Ã¢â‚¬â€ c'est ce
dossier qui doit etre servi par Nginx.

## Tests

```bash
npm test
```

## Structure du projet

```
src/app/
core/
models/            # user, project, audit, schedule, notification, admin
services/          # auth, project, audit, schedule, notification, admin, demo
guards/             # auth.guard, admin.guard
interceptors/       # auth.interceptor, error.interceptor
layout/               # main-layout (navbar, sidebar, cloche notifications)
shared/components/    # loading-spinner, toast-container, score-badge, notification-bell
features/
public/             # landing, login, register, verify-email
dashboard/          # tableau de bord
projects/           # liste, formulaire, detail projet
audits/              # lancement audit, resultats, historique
schedules/           # planifications recurrentes
admin/                # admin-dashboard, admin-users, admin-queue
profile/             # modification profil, mot de passe, suppression compte
## Points d'attention connus

- Lighthouse / CPU throttling : un audit local sur une seule CPU peut
  afficher un score Performance bas a cause du throttling simule mobile.
- Code splitting : les routes utilisent loadComponent (lazy loading).
- ThumbmarkJS : le fingerprint est calcule cote client, donc contournable.
