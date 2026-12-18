Retour : [[IQ Lab — Cerveau Projet]] | Voir aussi : [[02 - Règles & Sécurité]], [[04 - Moteur SQL, Kits & Gabarits]], [[06 - Worker IA, Quotas & Tests]]

## 0. Structure du dépôt GitHub (`Arpus404/iqlab`)
- `IQ-Lab-hybride/` : racine de l'application (frontend statique + Worker Cloudflare + tests).
- `Obsidian/` : coffre de documentation du projet (`IQ Lab — Cerveau Projet` + notes `01` à `14`).
- `.github/workflows/pages.yml` : déploiement automatique du contenu de `IQ-Lab-hybride/` vers GitHub Pages (`https://arpus404.github.io/iqlab/`) à chaque push sur `main`.
- [[05 - Base de données D1 (Schema)]]

- `README.md` : documentation publique à la racine du dépôt.
## 1. Frontend statique (GitHub Pages : https://arpus404.github.io/iqlab/)
- **`index.html`** :
  - Chargement modulaire : `<script type="module" src="js/app.js">`, CSP stricte (`default-src 'self'`, `script-src 'self'`, `connect-src 'self' https://iqlab.arpus.workers.dev`).
  - **6 vues principales** : `#sqlView`, `#ddlView`, `#modelView`, `#courseView`, `#codeView`, `#wampView`.
  - **Structure & modales** : barre supérieure (`.topbar`), barre latérale repliable (`#leftSidebar`, `#sbToggleBtn`), barre d'alerte (`#alertBar`), modales statiques (`#settingsModal`, `#apiModal`, `#ideaModal`) et modale injectée (`#accountModal`).
- **`css/styles.css`** :
  - 10 thèmes de base (dont `nuit-ardoise` par défaut), styles typographiques (`FONT_STYLES`), paternes de couleurs (`FONT_COLOR_PATTERNS`), échelle (`85 %` à `120 %`), taille de police (`13 px` à `18 px`) et chrono Examen (`90s`).
- **`js/app.js`** (chef d'orchestre UI, état & réseau) :
  - État principal (`STORAGE_KEY = 'iqlab_v1_state'`), comptes/session (`iqlab_v1_accounts`, `iqlab_v1_session`) et cooldown feedback (`iqlab_v1_feedback_last_sent`, `30 s`).
  - Fonctions clés : `setActiveTab`, `applySchemaKit`, `generateSqlQuestionWithAI`, `handleValidateSql`, `handleValidateDdl`, `renderModelView`, `renderCourseView`, `generateCodeQuestionWithAI`, `handleValidateCode`, `renderWampView`, `syncAccountProgress`, `checkAiConnection`.
  - Injection dynamique des sélecteurs de kit (`#schemaKitSel`, `#sqlKitSel`), de mode de génération (`#sqlGenModeSel`, `#codeGenModeSel`) et de la modale compte (`#accountBtn`, `#accountModal`).
- **`js/sql-engine.js`** (moteur SQL local en mémoire) :
  - Exports utilisés : `cloneDefaultDbRows`, `evalSelect`, `evalDML`, `sameSelectResult`, `sameDmlResult`, `normSQL`.
- **`js/schema-kits.js`** (schémas & jeux de données) :
  - Exports utilisés : `SCHEMA_KITS` (`complet`, `entreprise_rh`, `ecommerce`, `bibliotheque`, `scolarite`), `buildFullDbRows`, `getDbRowsForKit`, `rowsToSchema`.
- **`js/local-templates.js`** (gabarits déclaratifs purs) :
  - Exports utilisés : `SQL_KEYWORDS`, `DDL_KEYWORDS`, `CODE_KEYWORDS_BY_DOMAIN`, `DDL_EXERCISES`, `MODEL_SCENARIOS`, `BADGES`, `COURSE_LESSONS`, `CODE_DOMAINS`, `CODE_TEMPLATES`, `getAllSqlTemplates`, `extractReferencedTables`, `isSqlCompatibleWithKit`.

## 2. Backend Cloudflare Worker (https://iqlab.arpus.workers.dev)
- **`worker/src/index.js`** :
  - Routage hybride (`hybrid` / `gemini` / `local`) : essaie **Gemini** (`GEMINI_API_KEY`) en premier, bascule sur **Workers AI** (`env.AI.run`) en cas d'échec, puis laisse le navigateur utiliser `js/local-templates.js`.
  - Sécurité : vérification CORS (`ALLOWED_ORIGINS`), limite de taille de requête (`12 Ko`), validation stricte des paramètres et SQL/code généré.
  - **Routes API** :
    - `GET /api/health` : état du service et disponibilité des fournisseurs (`{ status, providers: { gemini, cloudflare }, fallback }`).
    - `POST /api/generate` : génération d'exercices (`sql`, `ddl`, `code`) selon difficulté, notion/domaine et kit actif.
    - `POST /api/feedback` : relais de la boîte à idées vers Discord (`#feedbacks` via `DISCORD_WEBHOOK_URL`).
    - `POST /api/auth/register` & `POST /api/auth/login` : création de compte et connexion (hachage PBKDF2 + sel, jeton signé HMAC-SHA256 via `AUTH_SECRET`).
    - `GET / PUT /api/progress` : lecture et sauvegarde de `state_json` dans Cloudflare D1.
- **`wrangler.jsonc` & Base D1** :
  - Worker `iqlab` (`main: "worker/src/index.js"`, `assets.directory: "."`, `run_worker_first: ["/api", "/api/*"]`).
  - Bindings : `AI` (Workers AI), `API_RATE_LIMITER` (`limit: 12`, `period: 60`), `DB` (Cloudflare D1 `iqlab_db`, tables `users` et `user_progress`).
  - Variables : `GEMINI_MODEL` (`gemini-3.5-flash-lite`), `AI_MODEL` (`@cf/meta/llama-3.3-70b-instruct-fp8-fast`), `ALLOWED_ORIGINS`.

## 3. Outillage, déploiement et tests
- **`package.json`** : scripts du projet, notamment `npm run check`.
- **`tests/check-project.mjs`** : vérifie la syntaxe (`node --check`), la présence des fonctions clés (`validate()`, `evalSelect(sql)`), l'absence de clés API côté client, la CSP, l'absence de reliquats IoT (`iot_capteurs`, `num_Capteur`, `val_Mesure`) et simule `/api/health`, CORS `403` et validation `400`.
- **`.assetsignore`** : exclut `node_modules/`, `.git/`, `.wrangler/`, `.dev.vars`, `tests/` et `*.md` pour éviter l'erreur Cloudflare d'asset > `25 MiB` (`workerd`).