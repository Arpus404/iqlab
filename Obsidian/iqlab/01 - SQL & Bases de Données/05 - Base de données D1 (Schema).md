# Schéma de base de données Cloudflare D1 (`iqlab_db`)

## Tables

### 1. `users`
- **id** (TEXT, PK) : UUID ou ID unique.
- **username** (TEXT) : Nom d'utilisateur (3-24 caractères, alphanumérique, `_`, `-`).
- **password_hash** (TEXT) : Hash PBKDF2-SHA256.
- **password_salt** (TEXT) : Sel hexadécimal.
- **created_at** (DATETIME) : Date de création.

### 2. `user_progress`
- **id** (INTEGER, PK) : Auto-incrément.
- **user_id** (TEXT, FK) : Référence à `users.id`.
- **state_json** (TEXT) : Objet JSON contenant la progression complète (exercices résolus, badges, XP, scores).
- **last_updated** (DATETIME) : Date de dernière mise à jour.

## Opérations Clés
- **Register** : Création d'utilisateur + insertion `user_progress` initial.
- **Login** : Vérification hash + génération de jeton HMAC-SHA256.
- **Sync Progress** : Mise à jour atomique de `state_json`.
