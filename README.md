# Révision SQL — Générateur d'exercices infini

Application web interactive permettant de s'entraîner à l'écriture de requêtes SQL sans QCM, avec génération dynamique d'énoncés à l'infini et correction instantanée.

**Tester l'application en ligne :** [https://arpus404.github.io/revision-sql/](https://arpus404.github.io/revision-sql/)

---

## Fonctionnalités

- **Génération infinie :** 24 gabarits paramétrés combinant aléatoirement tables, colonnes, opérateurs et valeurs pour renouveler les exercices à chaque clic.
- **Filtres ciblés :** Sélection par difficulté (Débutant, Intermédiaire) et par notion (`SELECT`, `WHERE`, `ORDER BY`, fonctions d'agrégation, `INSERT`, `UPDATE`, `DELETE`).
- **Éditeur assisté :** Barre d'insertion rapide des mots-clés SQL et validation au clavier (`Ctrl + Entrée`).
- **Correction instantanée :** Analyse de la requête saisie avec indices progressifs et solution détaillée.
- **Thème sombre / clair :** Interface adaptative avec sauvegarde automatique de la préférence via `localStorage`.

## Schéma de base de données travaillé

Les exercices s'appuient sur une base de données de supervision de capteurs composée de trois tables :

- **`capteurs`** (`num_Capteur`, `nom_Capteur`, `emplacement`)
- **`mesure`** (`id_mesure`, `date_Mesure`, `val_Mesure`, `num_Capteur`, `num_Mesure`)
- **`mesurandes`** (`num_Mesure`, `lib_Mesure`, `unite_Mesurandes`)

## Technologies utilisées

- **HTML5 / CSS3** (variables CSS, mise en page responsive)
- **JavaScript (Vanilla)** — 100 % côté client, sans bibliothèque externe
- **Hébergement :** GitHub Pages

## Utilisation en local

Aucune installation ni serveur n'est nécessaire : télécharge le dépôt et ouvre simplement `index.html` dans ton navigateur.
