Retour : [[IQ Lab — Cerveau Projet]] | Voir aussi : [[01 - Architecture & Fichiers]], [[05 - UI, Progression & Comptes]], [[06 - Worker IA, Quotas & Tests]]

## 1. Secrets et authentification (`worker/src/index.js`, `wrangler.jsonc`)
- **Zéro secret côté client** : aucune clé API (`GEMINI_API_KEY`), secret de signature (`AUTH_SECRET`) ni URL de webhook (`DISCORD_WEBHOOK_URL`) dans `index.html`, `css/styles.css`, `js/*.js`, `sessionStorage`, `wrangler.jsonc` ou le dépôt GitHub.
- **Stockage serveur uniquement** : secrets injectés via `npx wrangler secret put <NOM> --name iqlab` (et `.dev.vars` ignoré par Git en local), sans crochets ni espaces parasites autour des valeurs.
- **Authentification & base D1 (`iqlab_db`, binding `DB`)** :
  - Noms d'utilisateur validés (`3` à `24` caractères alphanumériques, `_` ou `-`).
  - Mots de passe hachés côté Worker avec **PBKDF2-SHA256** (`100 000` itérations) + sel aléatoire en hexadécimal (`users.password_hash`, `users.password_salt`).
  - Sessions signées via **HMAC-SHA256** (`AUTH_SECRET`), transmises en `Authorization: Bearer <token>` et vérifiées avec comparaison à temps constant (`timingSafeEqualHex`) et contrôle d'expiration (`exp`).

## 2. Sécurité Web, CORS & Worker
- **Content Security Policy (`index.html`)** :
  - `default-src 'self'`, `script-src 'self'`, `style-src 'self' 'unsafe-inline'`, `connect-src 'self' https://iqlab.arpus.workers.dev`, `img-src 'self' data:`, `object-src 'none'`, `base-uri 'none'`, `form-action 'none'`.
  - Interdiction stricte de tout `<script>` inline et de tout appel direct depuis le navigateur vers `generativelanguage.googleapis.com`.
- **Contrôle réseau & anti-abus (`worker/src/index.js`)** :
  - CORS restreint par liste blanche (`ALLOWED_ORIGINS` : `https://arpus404.github.io`, `https://iqlab.arpus.workers.dev`, `localhost:8000/5500`, `127.0.0.1:8000/5500`) avec rejet `403` hors origine autorisée.
  - Corps de requête plafonné à **12 Ko** (`MAX_BODY_BYTES`, rejet `413` sur `Content-Length` et taille réelle en octets) et rate-limiting approximatif par IP via `API_RATE_LIMITER` (**12 req/min**).
  - En-têtes défensifs systématiques (`X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store`) et messages d'erreur génériques côté client (pas de fuite de stack trace ou d'erreur brute fournisseur).
  - Suppression des commentaires SQL (`--` et `/* ... */`) avant analyse statique et **aucune exécution** de SQL ou de code arbitraire côté Worker.
- **Boîte à idées (`POST /api/feedback`)** : cooldown client de **30 s** (`iqlab_v1_feedback_last_sent`), rejet des messages vides/trop courts et protection anti-spam côté Worker.

## 3. Invariants pédagogiques et de validation
- **Moteur local & compatibilité kit** : la validation SQL repose sur `js/sql-engine.js` en mémoire (qui ne remplace pas un SGBD complet) ; toute question générée par l'IA doit être compatible avec le kit actif (`isSqlCompatibleWithKit` / `evalSelect`), sinon repli automatique sur le catalogue du kit actif.
- **Garde anti-cumul d'XP, score et série** : un exercice (`solvedIds`, `solvedDdlIds`, `solvedCodeIds`) ou une étape de modélisation (`solvedModelSteps`) déjà validé ne doit jamais réattribuer d'XP, incrémenter `scoreOk / scoreTotal` ni augmenter `streak` lors d'un reclic.
- **Énoncés sans spoiler & stabilité** : l'énoncé (`prompt`) formule uniquement le besoin fonctionnel (la syntaxe/solution reste dans `hint` ou la correction) ; conserver les IDs DOM existants et la compatibilité avec `tests/check-project.mjs` (`npm run check`).