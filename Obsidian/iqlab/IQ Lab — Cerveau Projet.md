# IQ Lab — Cerveau Projet

## Carte du coffre (Notes liées)


### 00 - Socle & Architecture
- [[01 - Architecture & Fichiers]]
- [[02 - Règles & Sécurité]]
- [[03 - Chantiers & Décisions]]
- [[05 - UI, Progression & Comptes]]
- [[06 - Worker IA, Quotas & Tests]]
- [[08 - Journal & Déploiements]]
- [[07 - Discord & Feedback]]


### 01 - SQL & Bases de Données
- [[04 - Moteur SQL, Kits & Gabarits]]
- [[07 - Référentiel Cours SQL]]

### 02 - Domaines Programmation
- [[09 - C++ POO]]
- [[10 - MicroPython]]
- [[11 - Python]]
- [[12 - HTML CSS JS]]
- [[13 - PHP & AJAX]]
- [[14 - Flask & Jinja2]]

## 1. Identité et objectif
- **Projet** : IQ Lab (`IQ-Lab-hybride`, dépôt `Arpus404/iqlab`), plateforme interactive d'apprentissage et de révision en SQL, modélisation (`MCD -> MLD -> SQL`), simulateur type Wamp/phpMyAdmin et programmation multi-domaines (`C++ POO`, `MicroPython`, `Python`, `HTML/CSS/JS`, `PHP/AJAX`, `Flask`).
- **Niveaux** : `Débutant`, `Intermédiaire`, `Expert` (et `Toutes` / `ALL` selon les vues).
- **Support de cours & kits (`SCHEMA_KITS`)** : `complet` (16 tables), `entreprise_rh` (5 tables), `ecommerce` (5 tables), `bibliotheque` (3 tables), `scolarite` (3 tables) + tables de référence du support `SQL.pdf` (`Utilisateur`, `Employer`, `Achat`, `Agence`) — détails dans [[04 - Moteur SQL, Kits & Gabarits]] et [[07 - Référentiel Cours SQL]].

## 2. Architecture technique
- **Frontend statique** (`https://arpus404.github.io/iqlab/`) : `index.html`, `css/styles.css`, `js/app.js`, `js/sql-engine.js`, `js/schema-kits.js`, `js/local-templates.js` — détails dans [[01 - Architecture & Fichiers]].
- **Backend** : Cloudflare Worker (`worker/src/index.js`, `wrangler.jsonc`) sur `https://iqlab.arpus.workers.dev` avec routage hybride (`Gemini -> Workers AI -> repli local`), base Cloudflare D1 (`iqlab_db`, binding `DB`, tables `users` et `user_progress`) et secret `AUTH_SECRET` — voir [[01 - Architecture & Fichiers]] et [[06 - Worker IA, Quotas & Tests]].
- **Routes connues** : `GET /api/health`, `POST /api/generate`, `POST /api/feedback`, `POST /api/auth/register`, `POST /api/auth/login`, `GET / PUT /api/progress`.
- **Progression & UI** : XP, score, série, mode examen (`90s`), thèmes (`nuit-ardoise`) et synchronisation compte — détails dans [[05 - UI, Progression & Comptes]].
- **Vérification & mises en ligne** : `tests/check-project.mjs` (`npm run check`) et suivi dans [[06 - Worker IA, Quotas & Tests]] et [[08 - Journal & Déploiements]].

## 3. Règles et invariants
- **Zéro secret côté client** : aucune clé API ni secret dans `index.html`, `js/*.js`, `sessionStorage` ou le dépôt — voir [[02 - Règles & Sécurité]].
- **Sécurité** : respecter la CSP de `index.html`, `ALLOWED_ORIGINS`, la limite de taille (`12 Ko`), le rate-limit (`12 req/min` par IP) et l'absence d'exécution arbitraire de code/SQL côté Worker — voir [[02 - Règles & Sécurité]].
- **Stabilité UI & moteur** : conserver les IDs DOM existants et la compatibilité avec `js/sql-engine.js` et `tests/check-project.mjs`.
- **Anti-cumul d'XP** : ne pas redonner d'XP, score ou série lors d'une re-validation d'un exercice ou d'une étape déjà résolu — voir [[02 - Règles & Sécurité]] et [[05 - UI, Progression & Comptes]].
- **Pédagogie & périmètre SQL** : énoncés sans spoiler (syntaxe/solution dans l'indice ou la correction), compatibilité stricte avec le kit actif et respect des limites du moteur local (`GRANT`/`REVOKE` et sous-requêtes imbriquées hors exécution `evalSelect`) — voir [[07 - Référentiel Cours SQL]].

## 4. Chantiers et points à surveiller
- Cohérence de l'arborescence entre la racine du dépôt (`Arpus404/iqlab`) et `IQ-Lab-hybride/` (GitHub Pages, Wrangler, `README.md`) — suivi dans [[03 - Chantiers & Décisions]].
- Finalisation de l'UI compte (`#accountBtn`, `#accountModal`) et synchronisation `GET / PUT /api/progress` sans mot de passe en clair côté navigateur.
- Alignement des modèles configurés (`wrangler.jsonc`, `worker/src/index.js`, `README.md`) et diagnostic `/api/health`.
- Extension complète de la génération IA + repli local sur l'ensemble des kits (`SCHEMA_KITS`) et exercices — suivi dans [[03 - Chantiers & Décisions]] et [[08 - Journal & Déploiements]].

## 5. Consigne pour l'IA
- Réponds de façon directe et pragmatique en ciblant les fichiers concernés et en respectant ces règles.