# IQ Lab — architecture hybride

IQ Lab conserve son interface statique GitHub Pages et son moteur pédagogique local. Les générations d'exercices peuvent désormais passer par un Worker Cloudflare : Gemini est essayé en premier, Workers AI prend le relais si Gemini échoue, puis l'application utilise ses gabarits locaux. Aucune clé fournisseur n'est envoyée au navigateur.

## Arborescence

- `index.html` : interface HTML.
- `css/styles.css` : styles et thèmes.
- `js/app.js` : logique de l'application et appels à l'API IQ Lab.
- `js/sql-engine.js` : moteur SQL pédagogique en mémoire partagé avec les tests.
- `worker/src/index.js` : API Cloudflare Worker, routage des fournisseurs, validation des réponses et compatibilité SQL.
- `wrangler.jsonc` : nom du Worker, binding Workers AI, modèle et origines autorisées.
- `tests/check-project.mjs` : contrôles statiques et tests d'intégration simulés.

## Architecture d'exécution

1. Le navigateur appelle `https://iqlab.arpus.workers.dev/api/generate`.
2. Le Worker valide la requête et construit lui-même le prompt à partir de valeurs autorisées.
3. Si `GEMINI_API_KEY` existe, il essaie Gemini (`gemini-3.5-flash-lite` par défaut via `GEMINI_MODEL`).
4. Si Gemini est absent, en erreur ou renvoie un JSON invalide, le Worker essaie Workers AI (`@cf/meta/llama-3.3-70b-instruct-fp8-fast` par défaut via `AI_MODEL`).
5. Le Worker vérifie la structure de l'exercice et la compatibilité SQL avec le moteur local avant de la renvoyer.
6. Si les deux fournisseurs échouent, le navigateur reprend les gabarits locaux.

La validation des réponses SQL reste effectuée par le moteur local de l'application. L'IA génère les énoncés et les solutions proposées ; elle ne décide pas à elle seule si une réponse utilisateur est correcte. Les exercices de programmation ne sont pas exécutés dans un bac à sable : leur correction reste structurelle.

## Configuration Cloudflare

Le projet cible le Worker déjà nommé `iqlab` et l'adresse `https://iqlab.arpus.workers.dev`.

### 1. Déployer le code Worker

Depuis la racine du projet, avec Node.js 18 ou supérieur :

```bash
npm install
npx wrangler login
npx wrangler deploy
```

La configuration `wrangler.jsonc` déclare le binding `AI` nécessaire à `env.AI.run()`, le modèle Workers AI, les origines CORS et un limiteur approximatif de 12 demandes par minute et par adresse IP. Le `namespace_id` du limiteur (`9137209`) doit être unique dans ton compte Cloudflare ; si Wrangler signale un conflit, remplace-le par un autre identifiant numérique unique.

Si ton Worker existant est déjà déployé via l'intégration GitHub de Cloudflare, vérifie que le répertoire racine est bien celui du dépôt et que la commande de déploiement est `npx wrangler deploy`. Évite de configurer simultanément deux pipelines qui publient des versions différentes du Worker.

### 2. Ajouter la clé Gemini en secret (facultatif)

Pour activer Gemini en priorité :

```bash
npx wrangler secret put GEMINI_API_KEY
```

Colle la clé dans l'invite Wrangler. Ne l'ajoute jamais à `index.html`, `js/app.js`, `wrangler.jsonc`, un fichier `.env` commité ou une capture publique. Tu peux aussi ne pas configurer ce secret : Workers AI sera alors le fournisseur principal.

### 3. Workers AI

Le binding `AI` est déclaré dans `wrangler.jsonc`. Il donne accès à `env.AI` sans clé API Gemini. Le modèle configuré par défaut est `@cf/meta/llama-3.3-70b-instruct-fp8-fast`. Si ce modèle n'est pas disponible dans ton compte ou si tu souhaites en changer, modifie `AI_MODEL` dans `wrangler.jsonc` en choisissant un modèle compatible dans le catalogue Cloudflare.

### 4. Origines autorisées

La valeur par défaut autorise :

- `https://arpus404.github.io`
- `https://iqlab.arpus.workers.dev`
- `http://localhost:8000` et `http://127.0.0.1:8000`
- `http://localhost:5500` et `http://127.0.0.1:5500`

Si tu utilises un autre domaine GitHub Pages, un domaine personnalisé ou un autre port local, ajoute son origine exacte à `ALLOWED_ORIGINS` dans `wrangler.jsonc`, séparée par une virgule, puis redéploie.

CORS limite les appels depuis les navigateurs mais ne constitue pas une authentification : un script externe peut appeler une API publique sans navigateur. Le limiteur intégré réduit les abus courants, mais ses compteurs sont approximatifs et locaux à une zone Cloudflare. Avant d'ouvrir largement le site, surveille les métriques et ajuste la limite. Pour un quota strict par compte utilisateur, il faudra ajouter une authentification et un stockage de quotas centralisé.

## Publication GitHub Pages

Publie à la racine du dépôt les fichiers et dossiers du répertoire `IQ-Lab-hybride/` (`index.html`, `css/`, `js/`, `worker/`, `wrangler.jsonc`, `package.json`, `tests/`, `README.md`) — ou configure le répertoire racine du déploiement Cloudflare/GitHub Pages sur `IQ-Lab-hybride/`. GitHub Pages continue à servir `index.html`. Le Worker est un déploiement distinct, même si les deux projets résident dans le même dépôt.

## Vérifications locales

```bash
npm install
npm run check
```

Le contrôle vérifie les références HTML/CSS/JS, la syntaxe JavaScript, l'absence de clé Gemini dans le navigateur, les règles CSP, CORS, la validation des paramètres et de compatibilité SQL, le masquage des erreurs internes, la génération Gemini/Workers AI simulée ainsi que le moteur SQL pédagogique (`SELECT`, `BETWEEN`, jointures, `GROUP BY`/`HAVING`, `ORDER BY`/`LIMIT`, DML et équivalences).

Pour tester Gemini en local sans publier la clé :

```bash
cp .dev.vars.example .dev.vars
```

Remplace ensuite la valeur factice dans `.dev.vars` par ta clé personnelle. Ce fichier est ignoré par Git. Ne le partage pas.

Pour lancer le Worker en local :

```bash
npx wrangler dev
```

Attention : les appels Workers AI en développement local utilisent le service distant Cloudflare ; ils consomment donc le quota du compte.

## Coûts et limites

- Gemini dépend du quota et des conditions de ton projet Google AI Studio ; le Worker ne garantit pas une disponibilité permanente.
- Workers AI dispose actuellement d'une allocation gratuite de 10 000 Neurons par jour. Au-delà, le comportement dépend du forfait : sur Free, les requêtes excédentaires échouent ; sur Paid, elles peuvent être facturées au tarif affiché par Cloudflare.
- Le Worker lui-même est soumis aux limites de requêtes et de CPU du forfait Cloudflare.
- Le mode local reste utilisable même si le Worker ou les deux fournisseurs IA sont indisponibles.

## Endpoints

- `GET /api/health` : indique si le Worker répond et quels fournisseurs sont configurés (ce n'est pas un test d'inférence réel).
- `POST /api/generate` : accepte `{"type":"sql","diff":"Débutant","concept":"WHERE"}` ou `{"type":"code","diff":"Intermédiaire","domain":"PYTHON"}`.

Les réponses de génération contiennent `exercise` et `provider`. Les erreurs sont renvoyées avec un statut HTTP explicite.

## Sécurité et limites connues

- Les secrets restent côté Worker.
- Les origines CORS sont limitées et les entrées sont contrôlées par liste blanche.
- Les corps de requête sont limités à 12 Ko et les réponses IA sont validées avant envoi.
- Aucune requête SQL ou aucun code utilisateur n'est exécuté par le Worker.
- Le moteur SQL demeure un moteur pédagogique simplifié en mémoire ; il ne remplace pas MySQL et ne comprend pas toute la grammaire SQL.
- Les tests fournis ne remplacent pas un test complet des interactions dans un vrai navigateur après déploiement.
