https://arpus404.github.io/revision/

∞ Révision SQL & Modélisation — Plateforme d'Apprentissage

Une plateforme web interactive, autonome et sans QCM dédiée à l'apprentissage pratique des bases de données relationnelles (SQL DML/DDL, modélisation Merise MCD/MLD et administration virtuelle façon WampServer / phpMyAdmin).

Déployable gratuitement en un seul fichier (index.html) sur GitHub Pages, sans serveur backend requis.

✨ Fonctionnalités actuelles

1. ⚡ Requêtes SQL (Base IoT)

Moteur hybride infini :

Mode Local autonome : 35+ gabarits combinatoires générant des milliers d'énoncés variés (SELECT, DISTINCT, WHERE, BETWEEN, IN, LIKE, ORDER BY, LIMIT, COUNT, AVG, MIN, MAX, INNER JOIN, GROUP BY, INSERT, UPDATE, DELETE).

Mode IA Infini (Optionnel) : Connexion directe à l'API gratuite Google Gemini (gemini-2.5-flash) via une clé Google AI Studio, avec bascule automatique sur le moteur local en cas de quota ou hors-ligne.

Exécution en mémoire : Dès qu'une requête est validée, le moteur calcule et affiche le résultat attendu directement sur les tables de référence (capteurs, mesure, mesurandes).

Diagnostic pédagogique : Détection intelligente des erreurs courantes (guillemets autour d'un nombre, oubli de WHERE sur UPDATE/DELETE, JOIN sans ON, etc.).

2. 🛠️ Atelier Création & Modification (DDL & DML)

Exercices pratiques sur la structure et l'évolution des tables :

CREATE TABLE avec contraintes PRIMARY KEY (simple ou composée), FOREIGN KEY ... REFERENCES et NOT NULL.

ALTER TABLE (ADD COLUMN, MODIFY COLUMN, ADD FOREIGN KEY).

UPDATE ... SET ... WHERE.

Visualisation en temps réel : Le schéma de la table cible à droite s'actualise automatiquement après l'exécution de la requête.

3. 📐 Parcours Modélisation : MCD → MLD → SQL

Diagrammes MCD interactifs en SVG natif sur plusieurs scénarios complets (Bibliothèque Municipale, Clinique Vétérinaire, Boutique E-Commerce).

Progression guidée en 3 étapes :

Lecture des entités, attributs soulignés (PK), associations et cardinalités (0,N), (1,1), (1,N).

Passage au MLD relationnel (migration des clés étrangères #FK et création des tables associatives).

Écriture et validation du script SQL CREATE TABLE correspondant.

4. 🖥️ Simulateur WampServer / phpMyAdmin Virtuel

Instance locale virtuelle en mémoire (localhost:3306 — Apache 2.4 · MariaDB 10.11 · PHP 8.3).

Arborescence des bases de données : Création (CREATE DATABASE), navigation et suppression de bases virtuelles.

Constructeur graphique & Console SQL :

Création visuelle de tables avec types (INT, VARCHAR, FLOAT, DATE, DATETIME, BOOLEAN), clés primaires (PK), AUTO_INCREMENT et clés étrangères (FK → table.colonne).

Onglets complets : Tables & Nouvelle table, Parcourir, Structure (PK / FK), Insérer et Console SQL.

Synchronisation & Export : Bouton pour injecter la base virtuelle directement dans l'éditeur Requêtes SQL et export complet au format .sql.

5. 📚 Cours & Exemples par Seuils

Fiches structurées selon trois niveaux de maîtrise :

🟢 Débutant : SELECT, WHERE, ORDER BY, LIMIT, INSERT, UPDATE.

🟡 Intermédiaire : INNER JOIN, GROUP BY, fonctions d'agrégation, CREATE TABLE (PK/FK).

🔴 Expert : ALTER TABLE, passage MCD → MLD avec clés primaires composées, ordre logique d'exécution SQL.

Chaque exemple dispose d'un bouton permettant de le charger instantanément dans l'éditeur correspondant.

🎨 Ergonomie, Gamification & Paramètres

Panneau latéral gauche dépliable : Navigation rapide entre les parcours, filtres par difficulté/notion et aperçu des prochains modules prévus (C++ POO, MicroPython, Python, HTML/CSS/JS, PHP/AJAX, Flask/Jinja2).

Gamification : Gain d'XP, montée de niveau, suivi de série (🔥) et badges déblocables, plus un Mode Examen chronométré (90 s) optionnel.

Personnalisation complète :

10 thèmes de couleurs reposants (Nuit Ardoise, Clair Papier, Forêt Émeraude, Dracula Violet, Nord Polaire, Terminal Matrix, Ambre Solaire, Océan Abysses, Cerise Nocturne, Sépia Doux).

Réglage de l'échelle globale de l'interface (85 % à 120 %) et de la taille de police (13 px à 18 px).

🔒 Sécurité & Architecture

Zéro innerHTML : L'ensemble des énoncés, tableaux, schémas SVG et colorations syntaxiques SQL est construit via des nœuds DOM natifs (createTextNode, createElement, createElementNS), éliminant tout risque d'injection XSS.

Content Security Policy (CSP) stricte : Bloque les scripts externes non autorisés et restreint les requêtes réseau sortantes uniquement vers generativelanguage.googleapis.com.

Gestion sécurisée de la clé API : Validation du format (^AIza...), transmission par en-tête HTTP x-goog-api-key (jamais dans l'URL) et stockage volatile en sessionStorage (effacement automatique à la fermeture de l'onglet).

🚀 Installation & Déploiement

Cloner ou télécharger le dépôt contenant index.html.

Ouvrir index.html directement dans un navigateur web moderne, ou activer GitHub Pages (Settings → Pages → branche main / /root) pour héberger la plateforme gratuitement.
