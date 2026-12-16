Retour : [[IQ Lab — Cerveau Projet]] | Voir aussi : [[04 - Moteur SQL, Kits & Gabarits]], [[01 - Architecture & Fichiers]]

## 1. Sources pédagogiques
- **Support de cours** : `SQL.pdf` (*BASE DE DONNÉES - LE LANGAGE SQL : STRUCTURED QUERY LANGUAGE*, 42 pages, MA QUALI / MA OUALI).
- **Support de TP avancé** : `TP8.2.sql` (base bancaire / ledger à 5 tables, 19 requêtes graduées de la projection simple jusqu'aux agrégations multi-tables et sous-requêtes).
- **Règles générales du cours** :
  - SGBD cités : Microsoft Access, Microsoft SQL Server, MySQL, Oracle.
  - Vocabulaire relationnel : **table**, **colonne** (attribut), **ligne** (tuple).
  - Une instruction SQL peut s'écrire sur plusieurs lignes et se termine toujours par `;`.
  - Limites du SQL rappelées dans le support : absence de boucles (`If`, `For`, `While`) et de schémas conditionnels des langages L3G (`C++`, `C#`, `Java`), pas de variables ni d'affectation, et légères variations de syntaxe ou de fonctions selon le SGBD.

## 2. Les 3 facettes du SQL dans le cours
- **LDD (Langage de Définition de Données)** :
  - Bases : `CREATE DATABASE [IF NOT EXISTS] nom_bdd ;`, `DROP DATABASE [IF EXISTS] nom_bdd ;`.
  - Tables : `CREATE TABLE nom_table (col1 type1 [options], ...) ;`, `RENAME TABLE nom_table TO nouveau_nom_table ;`, `DROP TABLE nom_table [CASCADE CONSTRAINTS] ;` (irréversible).
  - Modification (`ALTER TABLE nom_table ...`) : `ADD nom_col type`, `DROP nom_col`, `MODIFY nom_col nouveau_type`, `CHANGE ancien_nom nouveau_nom type`.
  - Types vus : numériques (`SMALLINT(n)`, `INTEGER(n)`, `REAL(n,p)`), temporels (`DATE`, `TIME`, `INTERVAL`), chaînes (`CHAR(n)`, `VARCHAR(n)`, `TEXT`).
  - Options vues : `NULL` (par défaut), `NOT NULL`, `AUTO_INCREMENT`, `DEFAULT 'valeur'`.
- **LMD (Langage de Manipulation de Données)** :
  - Écriture : `INSERT INTO table VALUES (...) ;`, `INSERT INTO table (col1, col2) VALUES (...) ;`, `INSERT INTO table SELECT ... FROM ... [WHERE ...] ;`, `UPDATE table SET col1 = expr1 [, ...] [WHERE condition(s)] ;` (sans `WHERE`, toute la table est modifiée), `DELETE FROM table [WHERE condition(s)] [LIMIT nbr_ligne] ;`.
  - Consultation : `SELECT [DISTINCT] expression(s) FROM table(s) [WHERE condition(s)] [GROUP BY col] [HAVING condition_agregat] [ORDER BY col [ASC|DESC]] [LIMIT [offset,] lignes] ;`.
  - Opérateurs `WHERE` : comparaisons (`=`, `<>`, `!=`, `<`, `>`, `<=`, `>=`), logiques (`AND`, `OR`, `IS NULL`, `IS NOT NULL`), appartenance/motifs (`IN (...)`, `NOT IN (...)`, `LIKE`, `NOT LIKE`, `BETWEEN n AND m`).
  - Fonctions vues : agrégation (`AVG()`, `COUNT()`, `MAX()`, `MIN()`, `SUM()`), chaînes (`CONCAT(str1, str2, ...)`, `LENGTH(str)`, `SUBSTRING(str, pos [, n])`, `UPPER()`, `LOWER()`).
  - Jointures : équijointure (`WHERE Employer.Ref = Agence.Ref`) et auto-jointure.
  - Sous-requêtes dans `WHERE` : entourées de `(...)`, `ORDER BY` interdit, un seul attribut dans le `SELECT` interne, comparées via opérateurs simples (`<`, `>`, `=`, `!=`) ou qualificateurs `ANY` / `IN` / `ALL`.
- **LCD (Langage de Contrôle de Données)** :
  - `GRANT liste_droits ON liste_tables TO liste_utilisateurs ;` (ex. `GRANT SELECT, INSERT ON Employer TO Scott ;`).
  - `REVOKE liste_droits ON liste_tables FROM liste_utilisateurs ;` (ex. `REVOKE INSERT, UPDATE, DELETE ON Employer FROM Public ;`).

## 3. Tables de référence du cours (`SQL.pdf`)
- **`Utilisateur`** : `Id`, `Nom`, `Prenom`, `Email`, `Date_naissance` (renommée ensuite `Age`), `Pays` (`DEFAULT 'France'`, puis `CHAR(2)`), `Ville`, `Code_postal`, `Nbr_achat`.
- **`Employer`** : `Id` (`IdE`), `Nom`, `Prenom`, `Sexe`, `Age`, `Rue`, `Ville`, `Pays`, `Salaire`, `Prime`, `Code_postal`, `Ref`.
- **`Achat`** : `id`, `client`, `tarif`, `date`.
- **`Agence`** : `Ref`, `Localite`, `Region`.

## 4. Cas pratique avancé : schéma bancaire (`TP8.2.sql`)
- **Modèle relationnel du TP** :
  - `personne` (`nom` PK/unique, date de naissance).
  - `adresse` (identifiant d'adresse ex. `'1FpqQn'`, propriétaire `personne`, `solde_initial`).
  - `bloc` (`bloctime` — horodatage commun à un ensemble de transferts).
  - `transfert` (`txid`, rattachement au `bloc`).
  - `entree` (`txid`, adresse débitée, montant retiré) et `sortie` (`txid`, adresse créditée, montant ajouté ; invariant : somme des entrées = somme des sorties par transfert).
- **Typologie des requêtes travaillées (Q1 à Q19)** :
  - *Niveau Débutant / Intermédiaire (Q1–Q9)* : filtres simples (`personne = 'Adalberto'`, `txid = 1`, `LIKE 'A%'`), filtres temporels (`juillet 2013`, `année 2014`), unions/participations (`entree` + `sortie` sur `'1FpqQn'`), regroupements (`GROUP BY txid` + `HAVING SUM(...) > 10000 AND txid > 100`) et calcul de solde d'une adresse (`solde_initial - SUM(entrees) + SUM(sorties)`).
  - *Niveau Expert (Q10–Q19)* : différence temporelle (`utilisées en 2013` mais `NOT IN octobre 2013`), comparaison de cardinalités (`COUNT` entrées > `COUNT` sorties par `txid`), vérification d'invariant (`SUM(entrees) = SUM(sorties)`), bilan global par personne (`solde final`), paires de personnes les plus fréquentes (auto-jointure entre `entree` et `sortie` sur `txid`), extrema d'activité (`TOP 1` sur `COUNT` entrées/sorties), blocs multi-personnes (`COUNT(DISTINCT personne) > 1`) et pourcentage de progression entre entrée et sortie par transfert.

## 5. Correspondance et limites avec le moteur local (`js/sql-engine.js`)
- **Bien couvert par le moteur en mémoire** : `SELECT`, `DISTINCT`, `WHERE` (`=`, `!=`, `<>`, `<`, `>`, `<=`, `>=`, `AND`, `OR`, `BETWEEN`, `IN`, `LIKE`, `IS NULL`, `IS NOT NULL`), `ORDER BY ASC/DESC`, `LIMIT`, `COUNT`, `SUM`, `AVG`, `MIN`, `MAX`, `GROUP BY`, `HAVING`, jointures (`JOIN` et virgule + `WHERE`), `INSERT`, `UPDATE`, `DELETE`.
- **Non évalué par le moteur d'exécution SQL local** :
  - `GRANT` / `REVOKE` (LCD) et `CREATE DATABASE` / `DROP DATABASE` : à réserver aux fiches de cours ou aux exercices de syntaxe DDL dédiés.
  - Sous-requêtes imbriquées (`WHERE Salaire > (SELECT AVG(Salaire) ...)`), `NOT IN (SELECT ...)`, `UNION`, `ANY` / `ALL`, expressions arithmétiques inter-agrégats complexes (`solde_initial - SUM(...) + SUM(...)`) et fonctions de dates (`YEAR()`, `MONTH()`) : ne pas en générer dans les exercices auto-corrigés par `evalSelect` tant que le moteur local ne les supporte pas.