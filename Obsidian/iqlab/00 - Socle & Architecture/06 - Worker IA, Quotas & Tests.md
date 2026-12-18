Retour : [[IQ Lab — Cerveau Projet]] | Voir aussi : [[01 - Architecture & Fichiers]], [[02 - Règles & Sécurité]], [[04 - Moteur SQL, Kits & Gabarits]]

## Chaîne de génération hybride (`worker/src/index.js`)
- **Modes côté client (`genMode`)** : `hybrid` (défaut), `gemini` ou `local`.
- **Ordre de priorité côté Worker (`POST /api/generate`)** :
  1. **Gemini** (via `GEMINI_API_KEY`, modèle configuré dans `wrangler.jsonc` / `worker/src/index.js`, ex. `gemini-3.5-flash-lite` ou `gemini-2.5-flash`).
  2. **Cloudflare Workers AI** (via `env.AI.run()`, ex. `@cf/meta/llama-3.3-70b-instruct-fp8-fast` ou `@cf/google/gemma-4-26b-a4b-it`, avec timeout de **18 s**).
  3. **Repli local côté navigateur** : si les deux fournisseurs échouent ou renvoient un exercice incompatible avec le kit actif, `js/app.js` pioche dans `js/local-templates.js` et affiche l'état de repli.
- **Validation stricte avant envoi** :
  - Construction du prompt côté serveur à partir de valeurs autorisées par liste blanche.
  - Validation SQL (`validateSqlForEngine`) : tables/colonnes autorisées, pas de sous-requêtes/UNION/fonctions non gérées par le moteur local, `WHERE` obligatoire sur `UPDATE`/`DELETE`, cohérence de difficulté.
  - Aucune fuite d'erreur brute Cloudflare/Gemini en cas d'erreur `503`.
  - **Quotas & modèles** : `GEMINI_MODEL` (`gemini-3.5-flash-lite` par défaut), `AI_MODEL` (`@cf/meta/llama-3.3-70b-instruct-fp8-fast` par défaut ; allocation gratuite de **10 000 Neurons/jour** sur Workers AI) et vérification D1 via `GET /api/health` (`db: true`).

## Contraintes opérationnelles et quotas (`wrangler.jsonc` & `.assetsignore`)
- **Limites réseau & sécurité** :
  - Corps de requête limité à **12 Ko**.
  - Rate-limiting approximatif par IP via binding `API_RATE_LIMITER` : **12 requêtes / minute** (`period: 60`).
  - Quotas fournisseurs à surveiller (notamment les Neurons/jour gratuits sur Workers AI et les erreurs `429`).
- **Déploiement & assets** :
  - URL Worker : `https://iqlab.arpus.workers.dev` | Frontend : `https://arpus404.github.io/iqlab/`.
  - `.assetsignore` doit exclure `node_modules/`, `.git/`, `.wrangler/`, `.dev.vars`, `tests/` et `*.md` pour éviter de dépasser la limite de **25 MiB** par asset lors du déploiement Wrangler.

## Suite de tests et vérifications (`tests/check-project.mjs`)

## Spécifications des modèles IA
- **Modèle Gemini** : `gemini-3.5-flash-lite` (Configuration par défaut dans `wrangler.jsonc`).
- **Modèle Workers AI** : `@cf/meta/llama-3.3-70b-instruct-fp8-fast`.
- **Repli local** : Utilise les gabarits de `js/local-templates.js` en cas d'échec des appels API (timeout > 18s ou erreur serveur).

- **Commande** : `npm run check` (doit retourner le code `0`).
- **Contrôles couverts** :
  - Présence et syntaxe (`node --check`) de `js/app.js`, `js/sql-engine.js`, `worker/src/index.js`.
  - Absence de clés API côté client (`sessionStorage`, `x-goog-api-key`, appel direct à `generativelanguage.googleapis.com`), absence de scripts inline et respect de la CSP.
  - Absence des anciens reliquats IoT (`iot_capteurs`, `num_Capteur`, `val_Mesure`) et de `js/sql-course-data.js`.
  - Tests simulés du Worker (`GET /api/health`, rejet CORS `403` sur origine invalide, rejet `400` sur requête invalide) et du moteur SQL (`evalSelect`, `evalDML`, `sameSelectResult`, `sameDmlResult`).