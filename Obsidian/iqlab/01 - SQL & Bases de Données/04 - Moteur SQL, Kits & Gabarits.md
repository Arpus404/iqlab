Retour : [[IQ Lab — Cerveau Projet]] | Voir aussi : [[01 - Architecture & Fichiers]], [[06 - Worker IA, Quotas & Tests]]

## Kits de schémas (`js/schema-kits.js`)
- **5 kits disponibles (`SCHEMA_KITS`)** :
  - `complet` : 16 tables (toutes les tables de référence + tables étendues).
  - `entreprise_rh` : 5 tables.
  - `ecommerce` : 5 tables.
  - `bibliotheque` : 3 tables.
  - `scolarite` : 3 tables (dont `etudiant`, `cours`, `inscription`).
- **Tables de référence issues du cours SQL** :
  - `Employer` (`Id`, `Nom`, `Prenom`, `Age`, `Salaire`, `Ville`, `Code_postal`, `Ref`)
  - `Achat` (`id`, `client`, `tarif`, `date`)
  - `Agence` (`Ref`, `Localite`, `Region`)
  - `Utilisateur` (`Id`, `Nom`, `Prenom`, `Email`, `Age`, `Pays`, `Ville`, `Code_postal`)
- **Sélecteur UI** : `#schemaKitSel` (`data-schemakit-select`) recharge `dbRows` via `getDbRowsForKit(kitKey)` et met à jour `#schemaBody`.

## Règles de compatibilité & limites du moteur (`js/sql-engine.js`)
- **Compatibilité stricte avec le kit actif** :
  - `extractReferencedTables(sql)` et `isSqlCompatibleWithKit(sql, activeDbRows)` vérifient que toutes les tables citées (`FROM`, `JOIN`) existent dans le kit actif (pas de repli hors-kit).
  - `extractDdlTargetTables(sql)` et `isDdlCompatibleWithKit(ddl, activeDbRows)` contrôlent les cibles `INSERT INTO`, `UPDATE`, `DELETE FROM`, `ALTER TABLE` et `REFERENCES` (les `CREATE TABLE` / `DROP TABLE` purs sans `REFERENCES` restent autorisés).
- **Capacités et limites de `js/sql-engine.js`** :
  - Fonctions clés : `cloneDefaultDbRows`, `evalSelect`, `evalDML`, `sameSelectResult`, `sameDmlResult`, `normSQL`.
  - Supporte `SELECT`, `DISTINCT`, `WHERE` (`AND`, `OR`, parenthèses, `BETWEEN ... AND ...`, `IN`, `LIKE`, `IS NULL` / `IS NOT NULL`), jointures par virgule et `JOIN` / `LEFT JOIN`, alias, `GROUP BY`, `HAVING`, `COUNT(DISTINCT ...)`, `SUM`, `AVG`, `MIN`, `MAX`, `ORDER BY` (colonnes, alias, agrégats) et équivalence sémantique DML (`INSERT`, `UPDATE`, `DELETE`).
  - Limite : moteur pédagogique en mémoire qui ne remplace pas un SGBD complet (MySQL/PostgreSQL) et refuse les syntaxes non supportées (ex. `UNION`, sous-requêtes complexes non gérées).

## Gabarits locaux (`js/local-templates.js`)
- **Données purement déclaratives + helpers purs** (aucune logique UI ni appel réseau) :
  - **SQL (`getAllSqlTemplates()`)** : 130 gabarits (`SQL_TEMPLATES` [20] + `EXTRA_KIT_SQL_TEMPLATES` [6] + `MASSIVE_SQL_TEMPLATES` [104]).
  - **DDL / DML (`DDL_EXERCISES`)** : 100 exercices (28 `CREATE TABLE`, 28 `ALTER TABLE`, 14 `DROP TABLE`, 10 `INSERT`, 10 `UPDATE`, 10 `DELETE`).
  - **Modélisation (`MODEL_SCENARIOS` & `BADGES`)** : parcours guidé en 3 étapes (`MCD -> MLD -> SQL`) débloquant des badges.
  - **Cours (`COURSE_LESSONS`) & Code (`CODE_DOMAINS`, `CODE_TEMPLATES`)** : domaines `SQL`, `CPP`, `MICROPYTHON`, `PYTHON`, `WEB`, `PHPAJAX`, `FLASK` sur les niveaux `Débutant`, `Intermédiaire`, `Expert` (avec module `0. Zéro base SQL` en débutant).
  - **Règle d'énoncé** : les `prompt` décrivent l'objectif fonctionnel sans spoiler la syntaxe ni la requête modèle, réservées à `hint` et à la correction.