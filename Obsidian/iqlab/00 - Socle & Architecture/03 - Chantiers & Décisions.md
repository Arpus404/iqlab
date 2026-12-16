Retour : [[IQ Lab — Cerveau Projet]] | Voir aussi : [[01 - Architecture & Fichiers]], [[02 - Règles & Sécurité]], [[06 - Worker IA, Quotas & Tests]]

## 1. En place et validé
- **Architecture hybride** : frontend statique (`https://arpus404.github.io/iqlab/`) couplé au Cloudflare Worker (`https://iqlab.arpus.workers.dev`) avec chaîne `Gemini -> Workers AI -> repli local`.
- **Base Cloudflare D1 (`iqlab_db`) & secrets** : tables `users` et `user_progress` créées sur D1 distant ; secrets `GEMINI_API_KEY`, `AUTH_SECRET` et `DISCORD_WEBHOOK_URL` configurés côté Worker.
- **Modularisation frontend** : séparation claire entre `js/app.js` (UI/état), `js/sql-engine.js` (moteur SQL), `js/schema-kits.js` (5 kits de schémas) et `js/local-templates.js` (gabarits purs sans logique UI/réseau).
- **Boîte à idées (`💡 Idées`)** : reliée à `POST /api/feedback` vers le salon Discord `#feedbacks`.
- **Outillage & contrôle qualité** : workflow local avec archive/éditeur IA (Antigravity) et vérification automatisée via `npm run check` (`tests/check-project.mjs`).
- **Arborescence & publication GitHub Pages** : dépôt harmonisé autour de `IQ-Lab-hybride/`, `Obsidian/`, `.github/workflows/pages.yml` et `README.md` mis à jour.

## 2. Chantiers en cours et points de vigilance
- **Arborescence du dépôt (`Arpus404/iqlab`)** : harmoniser la racine du dépôt GitHub avec le sous-dossier `IQ-Lab-hybride/` (chemins de déploiement GitHub Pages, `wrangler.jsonc`, `.assetsignore` et `README.md`).
- **Finalisation des comptes & synchro D1 côté UI** : s'assurer que le formulaire de connexion/inscription (`#accountModal`), le chargement initial via `GET /api/progress` et la sauvegarde `PUT /api/progress` utilisent uniquement le jeton serveur (sans stocker de mot de passe en clair dans `localStorage`).
- **Cohérence des modèles & endpoints** : aligner `GEMINI_MODEL`, `AI_MODEL` et la route `/api/health` entre `wrangler.jsonc`, `worker/src/index.js` et `README.md`.
- **Garde anti-cumul sur tous les ateliers** : vérifier que `awardPoints` verrouille `xp`, `scoreOk`, `scoreTotal` et `streak` de façon identique sur SQL, DDL, Code et Modélisation lors d'une re-validation.

## 3. Décisions d'architecture et méthode de travail
- **Modifications ciblées fichier par fichier** : intervenir uniquement sur les fichiers concernés en conservant les contrats d'exports et IDs DOM, puis valider systématiquement par `npm run check` et un test réel dans le navigateur.
- **Cerveau portable Obsidian (`IQLAB`)** : conserver le code source complet dans le dépôt Git et maintenir dans Obsidian uniquement la carte d'architecture, les invariants et le journal des décisions.