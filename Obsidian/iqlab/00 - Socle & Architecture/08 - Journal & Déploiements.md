Retour : [[IQ Lab — Cerveau Projet]] | Voir aussi : [[03 - Chantiers & Décisions]], [[06 - Worker IA, Quotas & Tests]]

## 1. Checklist avant chaque mise en ligne
1. Exécuter `npm run check` (`tests/check-project.mjs`) et vérifier le code retour `0`.
2. Vérifier l'absence de secrets côté client (`sessionStorage`, `x-goog-api-key`) et le respect de la CSP (`index.html`).
3. Pousser les modifications sur GitHub (`git push origin main`) pour actualiser GitHub Pages (`https://arpus404.github.io/iqlab/`).
4. Si `worker/src/index.js`, `wrangler.jsonc` ou `.assetsignore` a été modifié, déployer le Worker (`npx wrangler deploy`) vers `https://iqlab.arpus.workers.dev`.
5. Tester en conditions réelles dans le navigateur (`Ctrl + F5`) : `/api/health`, génération IA + repli local, validation SQL/DDL/Code, boîte à idées Discord et sauvegarde de progression.

## 2. Journal chronologique
- **2026-12 — Structuration du cerveau Obsidian (`IQLAB`)** : création de la note maître `IQ Lab — Cerveau Projet` et des 8 notes satellites (`01` à `08`) pour partager le contexte du projet avec Antigravity et les autres assistants IA.
- **2026-12 — Comptes, base D1 & secrets serveur** : création de la base Cloudflare D1 `iqlab_db` (tables `users` et `user_progress`), configuration de `AUTH_SECRET` via `npx wrangler secret put AUTH_SECRET --name iqlab`, et déploiement des routes `/api/auth/register`, `/api/auth/login` et `/api/progress`.
- **2026-12 — Modularisation & kits de schémas** : extraction des jeux de données dans `js/schema-kits.js` (`complet`, `entreprise_rh`, `ecommerce`, `bibliotheque`, `scolarite`) et des gabarits déclaratifs dans `js/local-templates.js`.
- **2026-12 — Socle hybride & boîte à idées** : mise en place du Worker `iqlab` (`Gemini -> Workers AI -> repli local`), de la boîte à idées (`POST /api/feedback` vers Discord `#feedbacks`) et de la suite de contrôle `tests/check-project.mjs`.

## 3. Automatisation CI/CD
- **GitHub Actions** : Le workflow `.github/workflows/pages.yml` automatise le déploiement vers GitHub Pages à chaque push sur `main`.
- **Wrangler** : Déploiement du Worker via `npx wrangler deploy`.
