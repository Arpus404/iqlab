Retour : [[IQ Lab — Cerveau Projet]] | Voir aussi : [[01 - Architecture & Fichiers]], [[02 - Règles & Sécurité]]

## Périmètre pédagogique (`PHPAJAX`)
- **Débutant** : superglobales (`$_GET`, `$_POST`), validation des entrées (`filter_input`, `htmlspecialchars`), en-tête JSON (`header('Content-Type: application/json')`) et `json_encode()`.
- **Intermédiaire** : accès base de données sécurisé via **PDO** et requêtes préparées (`$pdo->prepare()`, `execute()`), échanges asynchrones `fetch('api.php')` côté navigateur.
- **Expert** : architecture REST légère en PHP, codes de statut HTTP (`http_response_code`), protection CSRF et gestion des sessions.

## Mots-clés rapides (`CODE_KEYWORDS_BY_DOMAIN.PHPAJAX`)
- `<?php`, `header("Content-Type: application/json");`, `json_encode(`, `$_GET`, `$_POST`, `fetch("api.php")`, `PDO`, `prepare(`