const WORKER_BASE_URL = 'https://iqlab.arpus.workers.dev';
const STORAGE_KEY = 'iqlab_v1_state';
const AUTH_TOKEN_KEY = 'iqlab_v1_auth_token';
const AUTH_USER_KEY = 'iqlab_v1_auth_user';
const MAX_SQL_LEN = 600;
const MAX_CODE_LEN = 1400;

const SCHEMA_DEFAULT = {
  tables: {
    Employer: {
      cols: ['Id', 'Nom', 'Prenom', 'Age', 'Salaire', 'Ville', 'Code_postal', 'Ref'],
      types: { Id: 'INT', Nom: 'VARCHAR', Prenom: 'VARCHAR', Age: 'INT', Salaire: 'FLOAT', Ville: 'VARCHAR', Code_postal: 'VARCHAR', Ref: 'VARCHAR' },
      pk: 'Id',
      fk: { Ref: 'Agence.Ref' },
      rows: [
        { Id: 1, Nom: 'Gauthier', Prenom: 'Nelly', Age: 41, Salaire: 1650.99, Ville: 'Cergy', Code_postal: '95200', Ref: 'LIL01' },
        { Id: 2, Nom: 'Dupont', Prenom: 'Eric', Age: 52, Salaire: 1875.78, Ville: 'Nice', Code_postal: null, Ref: 'HAV01' },
        { Id: 3, Nom: 'Perez', Prenom: 'Frederic', Age: 27, Salaire: 1200.89, Ville: 'Nice', Code_postal: '06120', Ref: 'LIL02' },
        { Id: 4, Nom: 'Coquet', Prenom: 'Alex', Age: 41, Salaire: 1700.92, Ville: 'Lille', Code_postal: null, Ref: 'LIL01' }
      ]
    },
    Achat: {
      cols: ['id', 'client', 'tarif', 'date'],
      types: { id: 'INT', client: 'VARCHAR', tarif: 'FLOAT', date: 'DATE' },
      pk: 'id',
      fk: {},
      rows: [
        { id: 1, client: 'Pierre', tarif: 102, date: '2012-10-23' },
        { id: 2, client: 'Simon', tarif: 47, date: '2012-10-27' },
        { id: 3, client: 'Marie', tarif: 18, date: '2012-11-05' },
        { id: 4, client: 'Marie', tarif: 20, date: '2012-11-14' },
        { id: 5, client: 'Pierre', tarif: 160, date: '2012-12-03' }
      ]
    },
    Agence: {
      cols: ['Ref', 'Localite', 'Region'],
      types: { Ref: 'VARCHAR', Localite: 'VARCHAR', Region: 'VARCHAR' },
      pk: 'Ref',
      fk: {},
      rows: [
        { Ref: 'LIL01', Localite: 'Lille', Region: 'Hauts-de-France' },
        { Ref: 'LIL02', Localite: 'Lille', Region: 'Hauts-de-France' },
        { Ref: 'HAV01', Localite: 'Le Havre', Region: 'Normandie' }
      ]
    },
    Utilisateur: {
      cols: ['Id', 'Nom', 'Prenom', 'Email', 'Age', 'Pays', 'Ville', 'Code_postal'],
      types: { Id: 'INT', Nom: 'VARCHAR', Prenom: 'VARCHAR', Email: 'VARCHAR', Age: 'INT', Pays: 'VARCHAR', Ville: 'VARCHAR', Code_postal: 'VARCHAR' },
      pk: 'Id',
      fk: {},
      rows: [
        { Id: 1, Nom: 'Martin', Prenom: 'Lea', Email: 'lea@exemple.fr', Age: 29, Pays: 'France', Ville: 'Lyon', Code_postal: '69001' },
        { Id: 2, Nom: 'Bernard', Prenom: 'Lucas', Email: 'lucas@exemple.fr', Age: 34, Pays: 'France', Ville: 'Paris', Code_postal: '75010' }
      ]
    }
  }
};

const SQL_TEMPLATES = [
  {
    id: 'sql_1',
    concept: 'SELECT',
    diff: 'Débutant',
    xp: 20,
    startVerb: 'SELECT',
    prompt: 'Afficher toutes les colonnes et toutes les lignes de la table Employer.',
    hint: 'Utilise SELECT * suivi de FROM Employer;',
    requiredTokens: ['SELECT', '*', 'FROM', 'EMPLOYER'],
    solutions: ['SELECT * FROM Employer;'],
    explanation: 'SELECT * sélectionne toutes les colonnes de la table cible.'
  },
  {
    id: 'sql_2',
    concept: 'WHERE',
    diff: 'Débutant',
    xp: 25,
    startVerb: 'SELECT',
    prompt: 'Afficher le nom, le prénom et le salaire des employés habitant à Nice.',
    hint: "Filtre avec WHERE Ville = 'Nice'.",
    requiredTokens: ['SELECT', 'NOM', 'PRENOM', 'SALAIRE', 'FROM', 'EMPLOYER', 'WHERE', 'VILLE', 'NICE'],
    solutions: ["SELECT Nom, Prenom, Salaire FROM Employer WHERE Ville = 'Nice';"],
    explanation: 'La clause WHERE filtre les lignes selon une condition sur la colonne Ville.'
  },
  {
    id: 'sql_3',
    concept: 'ORDER BY',
    diff: 'Débutant',
    xp: 25,
    startVerb: 'SELECT',
    prompt: 'Afficher tous les employés triés par salaire décroissant.',
    hint: 'Utilise ORDER BY Salaire DESC.',
    requiredTokens: ['SELECT', 'FROM', 'EMPLOYER', 'ORDER BY', 'SALAIRE', 'DESC'],
    solutions: ['SELECT * FROM Employer ORDER BY Salaire DESC;'],
    explanation: 'ORDER BY Salaire DESC trie du plus grand salaire au plus petit.'
  },
  {
    id: 'sql_4',
    concept: 'Agrégation',
    diff: 'Intermédiaire',
    xp: 30,
    startVerb: 'SELECT',
    prompt: 'Calculer le salaire moyen de tous les employés.',
    hint: 'Utilise la fonction d’agrégation AVG(Salaire).',
    requiredTokens: ['SELECT', 'AVG', 'SALAIRE', 'FROM', 'EMPLOYER'],
    solutions: ['SELECT AVG(Salaire) FROM Employer;'],
    explanation: 'AVG() calcule la moyenne arithmétique d’une colonne numérique.'
  },
  {
    id: 'sql_5',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    xp: 35,
    startVerb: 'SELECT',
    prompt: 'Afficher chaque client de la table Achat et le montant total de ses achats.',
    hint: 'Utilise SUM(tarif) avec GROUP BY client.',
    requiredTokens: ['SELECT', 'CLIENT', 'SUM', 'TARIF', 'FROM', 'ACHAT', 'GROUP BY', 'CLIENT'],
    solutions: ['SELECT client, SUM(tarif) FROM Achat GROUP BY client;'],
    explanation: 'GROUP BY regroupe les lignes par client avant d’appliquer SUM(tarif).'
  },
  {
    id: 'sql_6',
    concept: 'GROUP BY',
    diff: 'Expert',
    xp: 45,
    startVerb: 'SELECT',
    prompt: 'Afficher la ville et le salaire moyen des employés par ville, uniquement pour les villes où le salaire moyen dépasse 1500, triés par salaire moyen décroissant.',
    hint: 'Combine GROUP BY Ville, HAVING AVG(Salaire) > 1500 et ORDER BY AVG(Salaire) DESC.',
    requiredTokens: ['SELECT', 'VILLE', 'AVG', 'SALAIRE', 'FROM', 'EMPLOYER', 'GROUP BY', 'VILLE', 'HAVING', '1500', 'ORDER BY', 'DESC'],
    solutions: ['SELECT Ville, AVG(Salaire) AS salaire_moyen FROM Employer GROUP BY Ville HAVING AVG(Salaire) > 1500 ORDER BY salaire_moyen DESC;'],
    explanation: 'HAVING filtre les groupes créés par GROUP BY après calcul des agrégats.'
  },
  {
    id: 'sql_7',
    concept: 'JOIN',
    diff: 'Intermédiaire',
    xp: 35,
    startVerb: 'SELECT',
    prompt: 'Afficher le nom de chaque employé ainsi que la localité de son agence (jointure entre Employer et Agence).',
    hint: 'Relie Employer.Ref et Agence.Ref avec INNER JOIN Agence ON Employer.Ref = Agence.Ref.',
    requiredTokens: ['SELECT', 'NOM', 'LOCALITE', 'FROM', 'EMPLOYER', 'JOIN', 'AGENCE', 'ON', 'REF'],
    solutions: ['SELECT Employer.Nom, Agence.Localite FROM Employer INNER JOIN Agence ON Employer.Ref = Agence.Ref;'],
    explanation: 'INNER JOIN associe chaque employé à son agence via la clé étrangère Ref.'
  },
  {
    id: 'sql_8',
    concept: 'DML',
    diff: 'Débutant',
    xp: 30,
    startVerb: 'UPDATE',
    prompt: 'Augmenter de 100 le salaire de l’employé dont l’Id est 3.',
    hint: 'Utilise UPDATE Employer SET Salaire = Salaire + 100 WHERE Id = 3;',
    requiredTokens: ['UPDATE', 'EMPLOYER', 'SET', 'SALAIRE', 'WHERE', 'ID', '3'],
    solutions: ['UPDATE Employer SET Salaire = Salaire + 100 WHERE Id = 3;'],
    explanation: 'Toujours préciser WHERE dans un UPDATE pour ne modifier que la ligne ciblée.'
  }
];

const DDL_EXERCISES = [
  {
    id: 'ddl_1',
    cat: 'CREATE',
    diff: 'Débutant',
    xp: 30,
    prompt: 'Créer une table Produit avec id (INT PRIMARY KEY), libelle (VARCHAR(100) NOT NULL) et prix (DECIMAL(10,2)).',
    hint: 'CREATE TABLE Produit (id INT PRIMARY KEY, libelle VARCHAR(100) NOT NULL, prix DECIMAL(10,2));',
    tableDesc: 'Nouvelle table Produit à créer dans la base.',
    cols: ['Colonne', 'Type', 'Contrainte'],
    beforeRows: [{ Colonne: '(aucune)', Type: '—', Contrainte: 'Table inexistante' }],
    afterRows: [
      { Colonne: 'id', Type: 'INT', Contrainte: 'PRIMARY KEY' },
      { Colonne: 'libelle', Type: 'VARCHAR(100)', Contrainte: 'NOT NULL' },
      { Colonne: 'prix', Type: 'DECIMAL(10,2)', Contrainte: 'NULL' }
    ],
    requiredTokens: ['CREATE TABLE', 'PRODUIT', 'ID', 'INT', 'PRIMARY KEY', 'LIBELLE', 'VARCHAR', 'PRIX'],
    solution: 'CREATE TABLE Produit (\n  id INT PRIMARY KEY,\n  libelle VARCHAR(100) NOT NULL,\n  prix DECIMAL(10,2)\n);',
    explanation: 'CREATE TABLE définit le schéma de la table, les types de colonnes et la clé primaire.'
  },
  {
    id: 'ddl_2',
    cat: 'ALTER',
    diff: 'Intermédiaire',
    xp: 35,
    prompt: 'Ajouter une colonne email de type VARCHAR(120) à la table Employer.',
    hint: 'Utilise ALTER TABLE Employer ADD COLUMN email VARCHAR(120);',
    tableDesc: 'Modification structurelle de la table Employer.',
    cols: ['Colonne', 'Type', 'Clé'],
    beforeRows: [
      { Colonne: 'Id', Type: 'INT', Clé: 'PRIMARY KEY' },
      { Colonne: 'Nom', Type: 'VARCHAR', Clé: '' },
      { Colonne: 'Salaire', Type: 'FLOAT', Clé: '' }
    ],
    afterRows: [
      { Colonne: 'Id', Type: 'INT', Clé: 'PRIMARY KEY' },
      { Colonne: 'Nom', Type: 'VARCHAR', Clé: '' },
      { Colonne: 'Salaire', Type: 'FLOAT', Clé: '' },
      { Colonne: 'email', Type: 'VARCHAR(120)', Clé: '' }
    ],
    requiredTokens: ['ALTER TABLE', 'EMPLOYER', 'ADD', 'EMAIL', 'VARCHAR'],
    solution: 'ALTER TABLE Employer ADD COLUMN email VARCHAR(120);',
    explanation: 'ALTER TABLE ... ADD COLUMN permet d’ajouter un attribut sans perdre les données existantes.'
  },
  {
    id: 'ddl_3',
    cat: 'UPDATE',
    diff: 'Débutant',
    xp: 25,
    prompt: "Mettre à jour le Code_postal de l'employé Eric Dupont (Id = 2) avec la valeur '76600'.",
    hint: "UPDATE Employer SET Code_postal = '76600' WHERE Id = 2;",
    tableDesc: 'Table Employer — Ligne Id = 2',
    cols: ['Id', 'Nom', 'Ville', 'Code_postal'],
    beforeRows: [{ Id: 2, Nom: 'Dupont', Ville: 'Nice', Code_postal: 'NULL' }],
    afterRows: [{ Id: 2, Nom: 'Dupont', Ville: 'Nice', Code_postal: "'76600'" }],
    requiredTokens: ['UPDATE', 'EMPLOYER', 'SET', 'CODE_POSTAL', '76600', 'WHERE', 'ID', '2'],
    solution: "UPDATE Employer SET Code_postal = '76600' WHERE Id = 2;",
    explanation: 'La clause WHERE Id = 2 garantit que seul Eric Dupont est mis à jour.'
  }
];

const MODEL_SCENARIOS = [
  {
    id: 'sc_biblio',
    title: '📚 Bibliothèque (Auteur & Livre)',
    theme: 'Bibliothèque',
    brief: 'Un auteur peut écrire plusieurs livres (1,N). Chaque livre est écrit par un seul auteur (1,1).',
    mcd: {
      entities: [
        { name: 'AUTEUR', attrs: ['id_auteur', 'nom_auteur', 'nationalite'] },
        { name: 'LIVRE', attrs: ['id_livre', 'titre', 'annee_pub'] }
      ],
      relation: { name: 'ÉCRIRE', card1: '1,N', card2: '1,1' }
    },
    step1Questions: [
      {
        q: 'Dans quelle table doit migrer la clé étrangère (#id_auteur) ?',
        options: ['Dans la table LIVRE (côté 1,1)', 'Dans la table AUTEUR (côté 1,N)', 'Dans une table de jointure'],
        answer: 0
      },
      {
        q: 'Quelle est la clé primaire de la table LIVRE ?',
        options: ['titre', 'id_livre', 'id_auteur'],
        answer: 1
      }
    ],
    mldHint: 'AUTEUR(id_auteur, nom_auteur, nationalite) — LIVRE(id_livre, titre, annee_pub, #id_auteur)',
    sqlStarter: 'CREATE TABLE Auteur (\n  id_auteur INT PRIMARY KEY,\n  nom_auteur VARCHAR(100) NOT NULL\n);\n\nCREATE TABLE Livre (\n  id_livre INT PRIMARY KEY,\n  titre VARCHAR(150) NOT NULL,\n  id_auteur INT,\n  FOREIGN KEY (id_auteur) REFERENCES Auteur(id_auteur)\n);'
  },
  {
    id: 'sc_commerce',
    title: '🛒 E-Commerce (Client & Commande)',
    theme: 'E-Commerce',
    brief: 'Un client passe zéro ou plusieurs commandes (0,N). Une commande appartient à un unique client (1,1).',
    mcd: {
      entities: [
        { name: 'CLIENT', attrs: ['id_client', 'nom', 'email'] },
        { name: 'COMMANDE', attrs: ['id_cmd', 'date_cmd', 'total'] }
      ],
      relation: { name: 'PASSER', card1: '0,N', card2: '1,1' }
    },
    step1Questions: [
      {
        q: 'Où se place la clé étrangère #id_client ?',
        options: ['Dans COMMANDE', 'Dans CLIENT', 'Nulle part'],
        answer: 0
      },
      {
        q: 'La clé étrangère #id_client peut-elle être NULL si la cardinalité côté COMMANDE est (1,1) ?',
        options: ['Non (NOT NULL)', 'Oui toujours'],
        answer: 0
      }
    ],
    mldHint: 'CLIENT(id_client, nom, email) — COMMANDE(id_cmd, date_cmd, total, #id_client)',
    sqlStarter: 'CREATE TABLE Client (\n  id_client INT PRIMARY KEY,\n  nom VARCHAR(80),\n  email VARCHAR(120)\n);'
  }
];

const BADGES = [
  { id: 'mcd_pro', name: 'Analyste MCD', desc: 'Valider les cardinalités MCD' },
  { id: 'mld_architect', name: 'Architecte MLD', desc: 'Construire un schéma MLD relationnel' },
  { id: 'ddl_builder', name: 'Bâtisseur SQL', desc: 'Générer les tables CREATE TABLE' },
  { id: 'polyglot_dev', name: 'Développeur Polyvalent', desc: 'Réussir un exercice de code' }
];

const COURSE_LESSONS = [
  {
    domain: 'SQL',
    domainLabel: '⚡ SQL & BDD',
    level: 'Débutant',
    title: 'Les bases du SELECT, WHERE et ORDER BY',
    summary: 'Interroger une table relationnelle, filtrer les enregistrements et trier les résultats.',
    points: [
      'SELECT choisit les colonnes à afficher (* pour toutes).',
      'WHERE filtre les lignes avant affichage (=, >, <, LIKE, IN, IS NULL).',
      'ORDER BY trie le résultat en ASC (croissant) ou DESC (décroissant).'
    ],
    codeExample: "SELECT Nom, Salaire\nFROM Employer\nWHERE Ville = 'Nice'\nORDER BY Salaire DESC;"
  },
  {
    domain: 'SQL',
    domainLabel: '⚡ SQL & BDD',
    level: 'Intermédiaire',
    title: 'Jointures (INNER JOIN) et Agrégations (GROUP BY)',
    summary: 'Relier plusieurs tables par clé étrangère et calculer des statistiques par groupe.',
    points: [
      'INNER JOIN relie deux tables sur leur clé primaire / étrangère.',
      'GROUP BY regroupe les lignes identiques pour appliquer COUNT, SUM, AVG.',
      'HAVING filtre les groupes après le calcul d’agrégation.'
    ],
    codeExample: 'SELECT Ville, AVG(Salaire) AS moy\nFROM Employer\nGROUP BY Ville\nHAVING AVG(Salaire) > 1500;'
  },
  {
    domain: 'CPP',
    domainLabel: '⚙️ C++ POO',
    level: 'Débutant',
    title: 'Classes, Encapsulation et Constructeurs',
    summary: 'Structurer ses objets C++ avec attributs privés et méthodes publiques.',
    points: [
      'private: protège les données membres contre les accès directs.',
      'public: expose les constructeurs, getters et méthodes.',
      'Le constructeur initialise les attributs dès l’instanciation.'
    ],
    codeExample: 'class Capteur {\nprivate:\n  double valeur;\npublic:\n  Capteur(double v) : valeur(v) {}\n  double lire() const { return valeur; }\n};'
  },
  {
    domain: 'MICROPYTHON',
    domainLabel: '🔌 MicroPython',
    level: 'Débutant',
    title: 'Piloter les broches GPIO et PWM sur ESP32',
    summary: 'Contrôler une LED, un bouton ou un servomoteur avec le module machine.',
    points: [
      'Pin(num, Pin.OUT) configure une sortie numérique.',
      'PWM(Pin(num), freq=1000) génère un signal modulé.',
      'time.sleep_ms() gère les temporisations.'
    ],
    codeExample: 'from machine import Pin\nimport time\nled = Pin(2, Pin.OUT)\nled.value(1)\ntime.sleep_ms(500)\nled.value(0)'
  },
  {
    domain: 'PYTHON',
    domainLabel: '🐍 Python',
    level: 'Débutant',
    title: 'Listes, dictionnaires et fonctions propres',
    summary: 'Manipuler les structures de données natives de Python de manière idiomatique.',
    points: [
      'Utilise def nom(params): avec annotations de type si utile.',
      'Les compréhensions de listes condensent filtrage et transformation.',
      'Les dictionnaires associent clés uniques et valeurs.'
    ],
    codeExample: 'def filtrer_positifs(notes: list[float]) -> list[float]:\n    return [n for n in notes if n >= 10]'
  },
  {
    domain: 'WEB',
    domainLabel: '🌐 HTML / CSS / JS',
    level: 'Débutant',
    title: 'DOM, événements et Flexbox/Grid',
    summary: 'Rendre une page web interactive et responsive en JavaScript moderne.',
    points: [
      'document.querySelector() sélectionne un élément du DOM.',
      'addEventListener("click", ...) réagit aux actions utilisateur.',
      'Flexbox aligne sur un axe, Grid structure en 2 dimensions.'
    ],
    codeExample: 'const btn = document.querySelector("#themeBtn");\nbtn.addEventListener("click", () => {\n  btn.classList.toggle("dark");\n});'
  },
  {
    domain: 'PHPAJAX',
    domainLabel: '🐘 PHP / AJAX',
    level: 'Intermédiaire',
    title: 'Endpoint JSON en PHP et appel Fetch API',
    summary: 'Échanger des données asynchrones entre le navigateur et un serveur PHP.',
    points: [
      'header("Content-Type: application/json") indique une réponse JSON.',
      'json_encode() convertit un tableau associatif PHP en JSON.',
      'fetch() côté JS récupère la réponse sans recharger la page.'
    ],
    codeExample: '<?php\nheader("Content-Type: application/json");\necho json_encode(["status" => "ok", "count" => 4]);'
  },
  {
    domain: 'FLASK',
    domainLabel: '🌶️ Flask / Jinja2',
    level: 'Intermédiaire',
    title: 'Routes Python Flask et templates Jinja2',
    summary: 'Créer une application web ou API REST légère en Python.',
    points: [
      '@app.route("/...") associe une URL à une fonction Python.',
      'render_template("page.html", items=...) injecte des variables dans Jinja2.',
      'jsonify() renvoie une réponse JSON propre.'
    ],
    codeExample: '@app.route("/api/ping")\ndef ping():\n    return jsonify({"ok": True})'
  }
];

const CODE_DOMAINS = {
  CPP: { label: '⚙️ C++ POO', desc: 'Programmation Orientée Objet en C++ : classes, constructeurs, const-correctness et héritage.' },
  MICROPYTHON: { label: '🔌 MicroPython', desc: 'Programmation embarquée sur ESP32 / Raspberry Pi Pico avec le module machine.' },
  PYTHON: { label: '🐍 Python', desc: 'Algorithmique, structures de données, fonctions et compréhensions en Python 3.' },
  WEB: { label: '🌐 HTML / CSS / JS', desc: 'Manipulation du DOM, événements, Flexbox/Grid et JavaScript ES6+.' },
  PHPAJAX: { label: '🐘 PHP / AJAX', desc: 'Scripts serveur PHP, requêtes préparées PDO et échanges JSON asynchrones via fetch().' },
  FLASK: { label: '🌶️ Flask / Jinja2', desc: 'Micro-framework Python Flask : routes, requêtes JSON et gabarits Jinja2.' }
};

const CODE_TEMPLATES = [
  {
    id: 'cpp_1',
    domain: 'CPP',
    diff: 'Débutant',
    xp: 25,
    prompt: 'Écrire une classe C++ nommée Rectangle avec deux attributs privés largeur et hauteur (double), un constructeur et une méthode aire() qui retourne largeur * hauteur.',
    hint: 'Utilise class Rectangle { private: double largeur, hauteur; public: ... };',
    requiredTokens: ['CLASS', 'RECTANGLE', 'PRIVATE', 'PUBLIC', 'AIRE', 'RETURN'],
    solution: 'class Rectangle {\nprivate:\n  double largeur;\n  double hauteur;\npublic:\n  Rectangle(double l, double h) : largeur(l), hauteur(h) {}\n  double aire() const { return largeur * hauteur; }\n};',
    memo: 'class Nom {\nprivate:\n  type attr;\npublic:\n  Nom(type a) : attr(a) {}\n};',
    explanation: 'L’encapsulation protège les attributs en private et expose l’interface en public.'
  },
  {
    id: 'mpy_1',
    domain: 'MICROPYTHON',
    diff: 'Débutant',
    xp: 25,
    prompt: 'En MicroPython, importer Pin depuis machine, configurer la broche 2 en sortie (Pin.OUT) et allumer la LED avec .value(1).',
    hint: 'from machine import Pin puis led = Pin(2, Pin.OUT) et led.value(1).',
    requiredTokens: ['FROM MACHINE IMPORT PIN', 'PIN(2', 'PIN.OUT', 'VALUE(1)'],
    solution: 'from machine import Pin\n\nled = Pin(2, Pin.OUT)\nled.value(1)',
    memo: 'from machine import Pin, PWM, ADC\np = Pin(2, Pin.OUT)',
    explanation: 'Pin(2, Pin.OUT) initialise la broche GPIO2 en sortie numérique.'
  },
  {
    id: 'py_1',
    domain: 'PYTHON',
    diff: 'Débutant',
    xp: 25,
    prompt: 'Écrire une fonction Python moyenne(liste) qui retourne la moyenne des nombres d’une liste (ou 0 si elle est vide).',
    hint: 'Utilise def moyenne(liste): avec sum(liste) / len(liste).',
    requiredTokens: ['DEF', 'MOYENNE', 'SUM', 'LEN', 'RETURN'],
    solution: 'def moyenne(liste):\n    if not liste:\n        return 0\n    return sum(liste) / len(liste)',
    memo: 'def ma_fonction(items):\n    return sum(items) / len(items)',
    explanation: 'Tester if not liste évite une division par zéro (ZeroDivisionError).'
  },
  {
    id: 'web_1',
    domain: 'WEB',
    diff: 'Débutant',
    xp: 25,
    prompt: 'En JavaScript, sélectionner le bouton #themeBtn avec document.querySelector et ajouter un écouteur click qui bascule la classe "dark" sur document.body.',
    hint: 'Utilise addEventListener("click", () => document.body.classList.toggle("dark")).',
    requiredTokens: ['QUERYSELECTOR', 'ADDEVENTLISTENER', 'CLICK', 'CLASSLIST.TOGGLE'],
    solution: 'const btn = document.querySelector("#themeBtn");\nbtn.addEventListener("click", () => {\n  document.body.classList.toggle("dark");\n});',
    memo: 'el.addEventListener("click", () => el.classList.toggle("active"));',
    explanation: 'classList.toggle() ajoute la classe si absente et la retire si présente.'
  },
  {
    id: 'php_1',
    domain: 'PHPAJAX',
    diff: 'Intermédiaire',
    xp: 30,
    prompt: 'Écrire un script PHP qui définit l’en-tête Content-Type: application/json et affiche avec echo json_encode un tableau contenant "ok" => true.',
    hint: 'Utilise header("Content-Type: application/json"); et echo json_encode(["ok" => true]);',
    requiredTokens: ['<?PHP', 'HEADER', 'APPLICATION/JSON', 'JSON_ENCODE'],
    solution: '<?php\nheader("Content-Type: application/json");\necho json_encode(["ok" => true]);',
    memo: 'header("Content-Type: application/json");\necho json_encode($data);',
    explanation: 'L’en-tête Content-Type permet à fetch().json() d’interpréter correctement la réponse.'
  },
  {
    id: 'flask_1',
    domain: 'FLASK',
    diff: 'Intermédiaire',
    xp: 30,
    prompt: 'Créer une route Flask @app.route("/api/status") qui retourne jsonify({"service": "ok"}).',
    hint: 'Décore une fonction def status(): avec @app.route("/api/status") et return jsonify(...).',
    requiredTokens: ['@APP.ROUTE', '/API/STATUS', 'DEF', 'RETURN', 'JSONIFY'],
    solution: '@app.route("/api/status")\ndef status():\n    return jsonify({"service": "ok"})',
    memo: 'from flask import Flask, jsonify\n@app.route("/api/test")\ndef test():\n    return jsonify({"ok": True})',
    explanation: 'jsonify() sérialise le dictionnaire Python en réponse HTTP JSON.'
  }
];

const SQL_KEYWORDS = [
  'SELECT', 'DISTINCT', '*', 'FROM', 'WHERE', 'AND', 'OR', 'BETWEEN',
  'IN', 'LIKE', 'IS NOT NULL', 'ORDER BY', 'ASC', 'DESC', 'LIMIT',
  'COUNT', 'AVG', 'SUM', 'GROUP BY', 'HAVING', 'JOIN', 'ON',
  'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM'
];

const DDL_KEYWORDS = [
  'CREATE TABLE', 'INT', 'VARCHAR(100)', 'DECIMAL(10,2)', 'DATE',
  'PRIMARY KEY', 'FOREIGN KEY', 'REFERENCES', 'NOT NULL', 'UNIQUE',
  'ALTER TABLE', 'ADD COLUMN', 'MODIFY COLUMN', 'DROP COLUMN',
  'UPDATE', 'SET', 'WHERE'
];

const CODE_KEYWORDS_BY_DOMAIN = {
  CPP: ['class', 'public:', 'private:', 'protected:', 'virtual', 'override', 'const', 'std::cout', 'std::vector', 'return 0;'],
  MICROPYTHON: ['from machine import Pin, PWM, ADC', 'import time', 'Pin(2, Pin.OUT)', '.value(1)', '.duty_u16()', 'while True:', 'time.sleep_ms(200)'],
  PYTHON: ['def ', 'return ', 'for ', 'in ', 'if ', 'elif ', 'else:', 'len(', 'sum(', '[x for x in '],
  WEB: ['document.querySelector(', 'addEventListener(', 'classList.toggle(', 'fetch(', 'async ', 'await ', 'display: flex;'],
  PHPAJAX: ['<?php', 'header("Content-Type: application/json");', 'json_encode(', '$_GET', '$_POST', 'fetch("api.php")'],
  FLASK: ['@app.route("/api/', 'methods=["GET", "POST"]', 'request.get_json()', 'jsonify(', 'render_template(']
};

const FONT_STYLES = {
  sans: {
    label: 'Moderne (Sans)',
    sans: 'Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    mono: '"JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    weight: '400',
    style: 'normal',
    letterSpacing: '0em',
    lineHeight: '1.5'
  },
  mono: {
    label: 'Code & Technique (Mono)',
    sans: '"JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    mono: '"JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    weight: '400',
    style: 'normal',
    letterSpacing: '-0.01em',
    lineHeight: '1.55'
  },
  serif: {
    label: 'Éditorial (Serif)',
    sans: 'Georgia, Cambria, "Times New Roman", Times, serif',
    mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    weight: '400',
    style: 'normal',
    letterSpacing: '0em',
    lineHeight: '1.58'
  },
  rounded: {
    label: 'Doux & Arrondi',
    sans: '"Nunito", "Quicksand", "Trebuchet MS", system-ui, sans-serif',
    mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    weight: '500',
    style: 'normal',
    letterSpacing: '0.01em',
    lineHeight: '1.55'
  },
  slab: {
    label: 'Atelier Slab',
    sans: '"Rockwell", "Roboto Slab", Georgia, serif',
    mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    weight: '500',
    style: 'normal',
    letterSpacing: '0em',
    lineHeight: '1.52'
  },
  display: {
    label: 'Impact & Titres',
    sans: '"Arial Black", "Impact", system-ui, sans-serif',
    mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    weight: '700',
    style: 'normal',
    letterSpacing: '0.015em',
    lineHeight: '1.45'
  }
};

const FONT_COLOR_PATTERNS = [
  {
    id: 'auto',
    label: 'Auto (Thème actif)',
    swatches: ['#38bdf8', '#c084fc', '#fbbf24'],
    apply: (root) => {
      root.classList.remove('font-pattern-prism');
      ['--tx', '--tx2', '--sky', '--ind', '--ok', '--warn', '--tok-kw', '--tok-str', '--tok-num']
        .forEach(v => root.style.removeProperty(v));
    }
  },
  {
    id: 'contrast',
    label: 'Contraste Max (Blanc / Or)',
    swatches: ['#ffffff', '#fde047', '#38bdf8'],
    apply: (root) => {
      root.classList.remove('font-pattern-prism');
      root.style.setProperty('--tx', '#ffffff');
      root.style.setProperty('--tx2', '#e2e8f0');
      root.style.setProperty('--sky', '#fde047');
      root.style.setProperty('--tok-kw', '#fde047');
      root.style.setProperty('--tok-str', '#4ade80');
      root.style.setProperty('--tok-num', '#38bdf8');
    }
  },
  {
    id: 'aurora',
    label: 'Aurore Menthe & Glacier',
    swatches: ['#5eead4', '#7dd3fc'],
    apply: (root) => {
      root.classList.remove('font-pattern-prism');
      root.style.setProperty('--tx', '#ecfeff');
      root.style.setProperty('--tx2', '#99f6e4');
      root.style.setProperty('--sky', '#5eead4');
      root.style.setProperty('--ind', '#7dd3fc');
      root.style.setProperty('--tok-kw', '#5eead4');
      root.style.setProperty('--tok-str', '#7dd3fc');
      root.style.setProperty('--tok-num', '#fde68a');
    }
  },
  {
    id: 'sunset',
    label: 'Coucher Soleil (Corail / Ambre)',
    swatches: ['#fb7185', '#fbbf24', '#f472b6'],
    apply: (root) => {
      root.classList.remove('font-pattern-prism');
      root.style.setProperty('--tx', '#fff1f2');
      root.style.setProperty('--tx2', '#fecdd3');
      root.style.setProperty('--sky', '#fb7185');
      root.style.setProperty('--ind', '#fbbf24');
      root.style.setProperty('--tok-kw', '#fb7185');
      root.style.setProperty('--tok-str', '#fbbf24');
      root.style.setProperty('--tok-num', '#f472b6');
    }
  },
  {
    id: 'cyber',
    label: 'Néon Cyber (Cyan / Magenta)',
    swatches: ['#22d3ee', '#e879f9'],
    apply: (root) => {
      root.classList.remove('font-pattern-prism');
      root.style.setProperty('--tx', '#f0f9ff');
      root.style.setProperty('--tx2', '#bae6fd');
      root.style.setProperty('--sky', '#22d3ee');
      root.style.setProperty('--ind', '#e879f9');
      root.style.setProperty('--tok-kw', '#22d3ee');
      root.style.setProperty('--tok-str', '#e879f9');
      root.style.setProperty('--tok-num', '#facc15');
    }
  },
  {
    id: 'royal',
    label: 'Lavande & Or Royal',
    swatches: ['#c4b5fd', '#facc15'],
    apply: (root) => {
      root.classList.remove('font-pattern-prism');
      root.style.setProperty('--tx', '#faf5ff');
      root.style.setProperty('--tx2', '#e9d5ff');
      root.style.setProperty('--sky', '#c4b5fd');
      root.style.setProperty('--ind', '#facc15');
      root.style.setProperty('--tok-kw', '#c4b5fd');
      root.style.setProperty('--tok-str', '#facc15');
      root.style.setProperty('--tok-num', '#86efac');
    }
  },
  {
    id: 'copper',
    label: 'Terre & Cuivre Brut',
    swatches: ['#fdba74', '#f97316', '#fbbf24'],
    apply: (root) => {
      root.classList.remove('font-pattern-prism');
      root.style.setProperty('--tx', '#ffedd5');
      root.style.setProperty('--tx2', '#fed7aa');
      root.style.setProperty('--sky', '#fb923c');
      root.style.setProperty('--ind', '#fbbf24');
      root.style.setProperty('--tok-kw', '#fb923c');
      root.style.setProperty('--tok-str', '#fde047');
      root.style.setProperty('--tok-num', '#4ade80');
    }
  },
  {
    id: 'prism',
    label: 'Paterne Prisme Dégradé',
    swatches: ['#38bdf8', '#c084fc', '#4ade80', '#fbbf24'],
    apply: (root) => {
      root.classList.add('font-pattern-prism');
      root.style.setProperty('--tx', '#f8fafc');
      root.style.setProperty('--tx2', '#cbd5e1');
      root.style.setProperty('--sky', '#38bdf8');
      root.style.setProperty('--ind', '#c084fc');
      root.style.setProperty('--tok-kw', '#38bdf8');
      root.style.setProperty('--tok-str', '#4ade80');
      root.style.setProperty('--tok-num', '#fbbf24');
    }
  }
];

function cloneSchema(src = SCHEMA_DEFAULT) {
  return JSON.parse(JSON.stringify(src));
}

function createInitialWampState() {
  return {
    running: true,
    activeDb: 'cours_sql',
    activeTable: 'Employer',
    activeTab: 'overview',
    databases: {
      cours_sql: cloneSchema(SCHEMA_DEFAULT),
      tp_entreprise: {
        label: 'TP Entreprise (RH & Ventes)',
        tables: {
          Departement: {
            cols: ['id_dept', 'nom_dept', 'budget'],
            types: { id_dept: 'INT', nom_dept: 'VARCHAR', budget: 'FLOAT' },
            pk: 'id_dept',
            fk: {},
            rows: [
              { id_dept: 10, nom_dept: 'Informatique', budget: 120000 },
              { id_dept: 20, nom_dept: 'Commerce', budget: 95000 },
              { id_dept: 30, nom_dept: 'RH', budget: 60000 }
            ]
          },
          Salarie: {
            cols: ['matricule', 'nom', 'poste', 'salaire', 'id_dept'],
            types: { matricule: 'INT', nom: 'VARCHAR', poste: 'VARCHAR', salaire: 'FLOAT', id_dept: 'INT' },
            pk: 'matricule',
            fk: { id_dept: 'Departement.id_dept' },
            rows: [
              { matricule: 101, nom: 'Moreau', poste: 'Dev Fullstack', salaire: 3400, id_dept: 10 },
              { matricule: 102, nom: 'Leroy', poste: 'Admin BDD', salaire: 3800, id_dept: 10 },
              { matricule: 103, nom: 'Petit', poste: 'Commercial', salaire: 2750, id_dept: 20 }
            ]
          }
        }
      }
    }
  };
}

function defaultState() {
  return {
    xp: 0,
    scoreOk: 0,
    scoreTotal: 0,
    streak: 0,
    solvedIds: [],
    solvedDdlIds: [],
    solvedCodeIds: [],
    solvedModelSteps: [],
    badges: [],
    activeTab: 'sql',
    activeCodeDomain: 'CPP',
    courseLevel: 'Débutant',
    courseDomain: 'ALL',
    sidebarCollapsed: false,
    schemaCollapsed: false,
    diff: 'Toutes',
    concept: 'Toutes',
    ddlCat: 'Toutes',
    codeDiff: 'Toutes',
    scenarioId: MODEL_SCENARIOS[0].id,
    modelStep: 1,
    mStep1Answers: {},
    mStep2Text: '',
    mStep3Text: '',
    ui: {
      theme: 'nuit-ardoise',
      scale: 100,
      fontSize: 15,
      fontStyle: 'sans',
      fontItalic: false,
      fontPattern: 'auto',
      fontColor: '',
      fontHue: null,
      examMode: false
    },
    wamp: createInitialWampState()
  };
}

function mergeWithDefaultState(parsed) {
  const base = defaultState();
  if (!parsed || typeof parsed !== 'object') return base;
  return {
    ...base,
    ...parsed,
    xp: Number.isFinite(Number(parsed.xp)) ? Math.max(0, Number(parsed.xp)) : 0,
    scoreOk: Number.isFinite(Number(parsed.scoreOk)) ? Math.max(0, Number(parsed.scoreOk)) : 0,
    scoreTotal: Number.isFinite(Number(parsed.scoreTotal)) ? Math.max(0, Number(parsed.scoreTotal)) : 0,
    streak: Number.isFinite(Number(parsed.streak)) ? Math.max(0, Number(parsed.streak)) : 0,
    solvedIds: Array.isArray(parsed.solvedIds) ? parsed.solvedIds : [],
    solvedDdlIds: Array.isArray(parsed.solvedDdlIds) ? parsed.solvedDdlIds : [],
    solvedCodeIds: Array.isArray(parsed.solvedCodeIds) ? parsed.solvedCodeIds : [],
    solvedModelSteps: Array.isArray(parsed.solvedModelSteps) ? parsed.solvedModelSteps : [],
    badges: Array.isArray(parsed.badges) ? parsed.badges : [],
    ui: { ...base.ui, ...(parsed.ui || {}) },
    wamp: parsed.wamp && parsed.wamp.databases ? parsed.wamp : createInitialWampState()
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    return mergeWithDefaultState(JSON.parse(raw));
  } catch {
    return defaultState();
  }
}

let state = loadState();
let schema = cloneSchema(SCHEMA_DEFAULT);
let customSchemaActive = false;
let currentQ = null;
let currentDdl = null;
let currentCodeQ = null;
let aiAvailable = null;
let aiProviders = { gemini: false, cloudflare: false };
let timerInterval = null;
let timerLeft = 90;
let sqlGenSeq = 0;
let codeGenSeq = 0;

let authToken = '';
let authUsername = '';
let cloudSyncTimer = null;

const $ = (id) => document.getElementById(id);

function loadAuthSession() {
  try {
    authToken = localStorage.getItem(AUTH_TOKEN_KEY) || '';
    authUsername = localStorage.getItem(AUTH_USER_KEY) || '';
  } catch {
    authToken = '';
    authUsername = '';
  }
}

function setAuthSession(token, username) {
  authToken = token || '';
  authUsername = username || '';
  try {
    if (authToken && authUsername) {
      localStorage.setItem(AUTH_TOKEN_KEY, authToken);
      localStorage.setItem(AUTH_USER_KEY, authUsername);
    } else {
      localStorage.removeItem(AUTH_TOKEN_KEY);
      localStorage.removeItem(AUTH_USER_KEY);
    }
  } catch {
    // Stockage indisponible
  }
  updateAuthUi();
}

async function syncProgressToCloudNow() {
  if (!authToken) return;
  try {
    const resp = await fetch(`${WORKER_BASE_URL}/api/progress`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`
      },
      body: JSON.stringify({ progress: state }),
      signal: AbortSignal.timeout(12_000)
    });
    if (resp.status === 401) {
      setAuthSession('', '');
      showAlert('Session expirée : reconnecte-toi pour synchroniser ta progression.');
    }
  } catch {
    // Sauvegarde locale conservée si le réseau est temporairement indisponible
  }
}

function scheduleCloudSync() {
  if (!authToken) return;
  if (cloudSyncTimer) clearTimeout(cloudSyncTimer);
  cloudSyncTimer = setTimeout(() => {
    cloudSyncTimer = null;
    syncProgressToCloudNow();
  }, 450);
}

function applyLoadedProgress(progressObj) {
  state = mergeWithDefaultState(progressObj);
  saveState(false);
  applyUiSettings();
  applySidebarState();
  updateHeaderStats();
  populateScenarioSelect();
  if ($('diffSel')) $('diffSel').value = state.diff;
  if ($('conceptSel')) $('conceptSel').value = state.concept;
  if ($('ddlCatSel')) $('ddlCatSel').value = state.ddlCat;
  if ($('codeDiffSel')) $('codeDiffSel').value = state.codeDiff;
  if ($('codeDomQuickSel')) $('codeDomQuickSel').value = state.activeCodeDomain;
  renderSchema();
  setActiveTab(state.activeTab || 'sql');
}

async function fetchCloudProgressOnBoot() {
  if (!authToken) return;
  try {
    const resp = await fetch(`${WORKER_BASE_URL}/api/progress`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${authToken}` },
      signal: AbortSignal.timeout(10_000)
    });
    if (resp.status === 401) {
      setAuthSession('', '');
      return;
    }
    const data = await resp.json().catch(() => ({}));
    if (resp.ok && data?.progress && typeof data.progress === 'object') {
      applyLoadedProgress(data.progress);
    }
  } catch {
    // Mode local en repli
  }
}

function saveState(syncCloud = true) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Stockage indisponible
  }
  if (syncCloud) {
    scheduleCloudSync();
  }
}

function getLevelInfo(xp) {
  const level = Math.floor(xp / 100) + 1;
  const intoLevel = xp % 100;
  return { level, intoLevel, toNext: 100 - intoLevel };
}

function showAlert(msg) {
  const bar = $('alertBar');
  const txt = $('alertTxt');
  if (!bar || !txt) return;
  txt.textContent = msg;
  bar.classList.remove('hidden');
}

function hideAlert() {
  $('alertBar')?.classList.add('hidden');
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// --- Interface Compte / Connexion / Inscription ---

function updateAuthUi() {
  const btn = $('authOpenBtn');
  if (btn) {
    btn.textContent = authUsername ? `👤 ${authUsername}` : '🔐 Compte';
    btn.title = authUsername
      ? `Connecté en tant que ${authUsername} — cliquer pour gérer le compte`
      : 'Se connecter ou créer un compte pour sauvegarder en ligne';
  }
  const badge = $('authStatusBadge');
  if (badge) {
    badge.textContent = authUsername
      ? `Connecté : ${authUsername} (Synchro D1 active)`
      : 'Mode invité (sauvegarde locale uniquement)';
    badge.style.color = authUsername ? 'var(--ok)' : 'var(--tx2)';
  }
  $('authLogoutBtn')?.classList.toggle('hidden', !authUsername);
}

function setAuthModalMode(mode) {
  const isRegister = mode === 'register';
  const modal = $('authModal');
  if (modal) modal.dataset.mode = isRegister ? 'register' : 'login';
  if ($('authModalTitle')) {
    $('authModalTitle').textContent = isRegister ? '✨ Créer un compte IQ Lab' : '🔐 Connexion à ton compte';
  }
  if ($('authSubmitBtn')) {
    $('authSubmitBtn').textContent = isRegister ? 'Créer le compte' : 'Se connecter';
  }
  $('authTabLogin')?.classList.toggle('active', !isRegister);
  $('authTabRegister')?.classList.toggle('active', isRegister);
  if ($('authFeedback')) {
    $('authFeedback').textContent = '';
    $('authFeedback').className = 'hidden';
  }
}

function openAuthModal(defaultMode = 'login') {
  ensureAuthUi();
  updateAuthUi();
  setAuthModalMode(defaultMode);
  $('authModal')?.classList.remove('hidden');
  setTimeout(() => $('authUsernameInput')?.focus(), 30);
}

function closeAuthModal() {
  $('authModal')?.classList.add('hidden');
}

async function handleAuthSubmit(e) {
  e.preventDefault();
  const mode = $('authModal')?.dataset.mode === 'register' ? 'register' : 'login';
  const username = ($('authUsernameInput')?.value || '').trim();
  const password = $('authPasswordInput')?.value || '';
  const fb = $('authFeedback');
  const submitBtn = $('authSubmitBtn');

  if (!username || !password) {
    if (fb) {
      fb.className = 'fb ko';
      fb.classList.remove('hidden');
      fb.textContent = 'Renseigne ton nom d’utilisateur et ton mot de passe.';
    }
    return;
  }

  const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
  const payload = mode === 'register' ? { username, password, progress: state } : { username, password };

  if (submitBtn) submitBtn.disabled = true;
  try {
    const resp = await fetch(`${WORKER_BASE_URL}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15_000)
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data?.token) {
      throw new Error(data?.error || `Erreur HTTP ${resp.status}`);
    }

    setAuthSession(data.token, data.username || username);
    if (data.progress && typeof data.progress === 'object') {
      applyLoadedProgress(data.progress);
    } else {
      await syncProgressToCloudNow();
    }

    if ($('authPasswordInput')) $('authPasswordInput').value = '';
    closeAuthModal();
    showAlert(`Connecté en tant que ${authUsername} — progression synchronisée avec la base D1.`);
  } catch (err) {
    if (fb) {
      fb.className = 'fb ko';
      fb.classList.remove('hidden');
      fb.textContent = err?.message || 'Impossible de se connecter.';
    }
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
}

function ensureAuthUi() {
  if (!$('authOpenBtn')) {
    const anchor = $('settingsBtn') || $('apiBtn') || document.querySelector('header .row:last-child') || document.querySelector('header');
    if (anchor) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'authOpenBtn';
      btn.className = 'btn';
      btn.textContent = '🔐 Compte';
      btn.addEventListener('click', () => openAuthModal(authUsername ? 'login' : 'login'));
      if (anchor.parentNode && anchor.tagName === 'BUTTON') {
        anchor.parentNode.insertBefore(btn, anchor);
      } else {
        anchor.appendChild(btn);
      }
    }
  }

  if (!$('authModal')) {
    const modal = document.createElement('div');
    modal.id = 'authModal';
    modal.className = 'modal-backdrop hidden';
    modal.dataset.mode = 'login';
    modal.innerHTML = `
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="authModalTitle" style="max-width:420px;">
        <div class="flex-bt" style="margin-bottom:10px;">
          <strong id="authModalTitle" style="font-size:1rem;">🔐 Connexion à ton compte</strong>
          <button type="button" id="closeAuthModalBtn" class="btn" aria-label="Fermer">✕</button>
        </div>
        <div id="authStatusBadge" style="font-size:.8rem;margin-bottom:10px;"></div>
        <div class="row" style="margin-bottom:12px;gap:6px;">
          <button type="button" id="authTabLogin" class="btn active" style="flex:1;">Connexion</button>
          <button type="button" id="authTabRegister" class="btn" style="flex:1;">Inscription</button>
        </div>
        <form id="authForm" style="display:flex;flex-direction:column;gap:10px;">
          <label style="display:flex;flex-direction:column;gap:4px;font-size:.82rem;">
            <span>Nom d’utilisateur (3 à 24 car. : lettres, chiffres, _ ou -)</span>
            <input type="text" id="authUsernameInput" class="wamp-in" autocomplete="username" maxlength="24" required placeholder="ex: lucas_sql">
          </label>
          <label style="display:flex;flex-direction:column;gap:4px;font-size:.82rem;">
            <span>Mot de passe (6 caractères minimum)</span>
            <input type="password" id="authPasswordInput" class="wamp-in" autocomplete="current-password" maxlength="128" required placeholder="••••••••">
          </label>
          <div id="authFeedback" class="hidden" style="font-size:.82rem;"></div>
          <div class="flex-bt" style="margin-top:4px;gap:8px;">
            <button type="button" id="authLogoutBtn" class="btn hidden" style="color:var(--warn);">Déconnexion</button>
            <div class="row" style="margin-left:auto;gap:8px;">
              <button type="button" id="cancelAuthModalBtn" class="btn">Annuler</button>
              <button type="submit" id="authSubmitBtn" class="btn btn-primary">Se connecter</button>
            </div>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(modal);

    $('closeAuthModalBtn')?.addEventListener('click', closeAuthModal);
    $('cancelAuthModalBtn')?.addEventListener('click', closeAuthModal);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeAuthModal();
    });
    $('authTabLogin')?.addEventListener('click', () => setAuthModalMode('login'));
    $('authTabRegister')?.addEventListener('click', () => setAuthModalMode('register'));
    $('authForm')?.addEventListener('submit', handleAuthSubmit);
    $('authLogoutBtn')?.addEventListener('click', () => {
      setAuthSession('', '');
      closeAuthModal();
      showAlert('Déconnecté. Ta progression reste enregistrée localement.');
    });
  }

  updateAuthUi();
}

// --- Fin interface Compte ---

function highlightSqlTokens(sql) {
  const safe = escapeHtml(sql);
  const kwPattern = /\b(SELECT|DISTINCT|FROM|WHERE|AND|OR|BETWEEN|IN|LIKE|IS NOT NULL|IS NULL|ORDER BY|ASC|DESC|LIMIT|COUNT|AVG|SUM|MIN|MAX|GROUP BY|HAVING|INNER JOIN|LEFT JOIN|RIGHT JOIN|JOIN|ON|INSERT INTO|VALUES|UPDATE|SET|DELETE FROM|CREATE TABLE|ALTER TABLE|ADD COLUMN|MODIFY COLUMN|DROP COLUMN|PRIMARY KEY|FOREIGN KEY|REFERENCES|NOT NULL|UNIQUE|INT|VARCHAR|DECIMAL|FLOAT|DATE)\b/gi;
  return safe
    .replace(/('[^']*')/g, '<span class="tok-str">$1</span>')
    .replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="tok-num">$1</span>')
    .replace(kwPattern, (m) => `<span class="tok-kw">${m.toUpperCase()}</span>`);
}

function hexToRgb(hex) {
  const clean = String(hex || '').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16)
  };
}

function hslToHex(h, s, l) {
  const hue = ((Number(h) % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, Number(s))) / 100;
  const lig = Math.max(0, Math.min(100, Number(l))) / 100;
  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lig - c / 2;
  let r1 = 0, g1 = 0, b1 = 0;
  if (hue < 60) { r1 = c; g1 = x; }
  else if (hue < 120) { r1 = x; g1 = c; }
  else if (hue < 180) { g1 = c; b1 = x; }
  else if (hue < 240) { g1 = x; b1 = c; }
  else if (hue < 300) { r1 = x; b1 = c; }
  else { r1 = c; b1 = x; }
  const toHex = (n) => Math.round((n + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r1)}${toHex(g1)}${toHex(b1)}`;
}

function syncFontPatternButtons() {
  const activeId = state.ui.fontPattern || 'auto';
  document.querySelectorAll('.font-pattern-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.pattern === activeId);
  });
}

function applyCustomFontColor(hexColor, hueDeg = null) {
  const root = document.documentElement;
  const normalized = (hexColor || '').trim();
  if (!normalized) {
    state.ui.fontColor = '';
    if (hueDeg === null) state.ui.fontHue = null;
    root.style.removeProperty('--font-custom-color');
    root.style.removeProperty('--font-custom-muted');
    root.style.removeProperty('--font-custom-accent');
    if ($('fontColorHex')) $('fontColorHex').value = '';
    if ($('fontColorHue') && hueDeg === null) $('fontColorHue').value = '200';
    applyUiSettings();
    saveState();
    return;
  }

  const rgb = hexToRgb(normalized);
  if (!rgb) return;
  const upperHex = normalized.startsWith('#') ? normalized.toUpperCase() : `#${normalized.toUpperCase()}`;
  state.ui.fontColor = upperHex;
  if (typeof hueDeg === 'number' && !Number.isNaN(hueDeg)) {
    state.ui.fontHue = hueDeg;
  }

  const accentHex = hslToHex(((state.ui.fontHue ?? 200) + 45) % 360, 88, 68);
  root.style.setProperty('--font-custom-color', upperHex);
  root.style.setProperty('--font-custom-muted', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.78)`);
  root.style.setProperty('--font-custom-accent', accentHex);

  if ($('fontColorPicker')) $('fontColorPicker').value = upperHex;
  if ($('fontColorHex')) $('fontColorHex').value = upperHex;
  if ($('fontColorHue') && typeof state.ui.fontHue === 'number') {
    $('fontColorHue').value = String(state.ui.fontHue);
  }

  applyUiSettings();
  saveState();
}

function ensureFontCustomizerControls() {
  const modal = $('settingsModal');
  if (!modal) return;
  const modalCard = modal.querySelector('.modal') || modal.querySelector('.modal-card') || modal.firstElementChild;
  if (!modalCard) return;

  let box = $('fontCustomizerBox');
  if (!box) {
    box = document.createElement('div');
    box.id = 'fontCustomizerBox';
    box.style.cssText = 'margin-top:12px;padding-top:12px;border-top:1px solid var(--bd);display:flex;flex-direction:column;gap:10px;';

    const swatchesHtml = FONT_COLOR_PATTERNS.map((p) => {
      const dots = p.swatches
        .map((c) => `<span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${c};border:1px solid rgba(255,255,255,0.25);"></span>`)
        .join('');
      return `
        <button type="button" class="btn font-pattern-btn" data-pattern="${p.id}" style="justify-content:space-between;font-size:0.78rem;padding:6px 9px;">
          <span>${escapeHtml(p.label)}</span>
          <span style="display:inline-flex;gap:3px;align-items:center;margin-left:6px;">${dots}</span>
        </button>
      `;
    }).join('');

    box.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        <strong style="font-size:0.85rem;color:var(--sky);">🎨 Styles &amp; Paternes de Couleurs de Police</strong>
        <select id="fontStyleSel" class="wamp-in" style="max-width:210px;" aria-label="Style de police">
          ${Object.entries(FONT_STYLES).map(([k, v]) => `<option value="${k}">${escapeHtml(v.label)}</option>`).join('')}
        </select>
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        <label style="display:inline-flex;align-items:center;gap:6px;font-size:0.8rem;cursor:pointer;">
          <input type="checkbox" id="italicTextChk" class="switch-chk">
          <span>Italique</span>
        </label>
        <div style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <input type="color" id="fontColorPicker" value="#38bdf8" aria-label="Couleur personnalisée de la police" style="width:32px;height:28px;padding:0;border:none;background:none;cursor:pointer;">
          <input type="text" id="fontColorHex" class="wamp-in mono" maxlength="7" placeholder="#38BDF8" aria-label="Code hexadécimal couleur police" style="width:86px;">
          <input type="range" id="fontColorHue" min="0" max="359" step="1" value="200" aria-label="Teinte couleur police" style="width:90px;">
          <button type="button" id="resetFontColorBtn" class="btn" style="padding:4px 8px;font-size:0.74rem;">Réinit.</button>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:6px;">
        ${swatchesHtml}
      </div>
    `;

    const footerRow = modalCard.querySelector('.flex-bt:last-child');
    if (footerRow) {
      modalCard.insertBefore(box, footerRow);
    } else {
      modalCard.appendChild(box);
    }

    $('fontStyleSel')?.addEventListener('change', (e) => {
      state.ui.fontStyle = e.target.value;
      applyUiSettings();
      saveState();
    });

    $('italicTextChk')?.addEventListener('change', (e) => {
      state.ui.fontItalic = Boolean(e.target.checked);
      applyUiSettings();
      saveState();
    });

    box.querySelectorAll('.font-pattern-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.ui.fontPattern = btn.dataset.pattern || 'auto';
        state.ui.fontColor = '';
        state.ui.fontHue = null;
        if ($('fontColorHex')) $('fontColorHex').value = '';
        applyUiSettings();
        saveState();
      });
    });

    $('fontColorPicker')?.addEventListener('input', (e) => {
      state.ui.fontPattern = 'custom';
      applyCustomFontColor(e.target.value);
    });

    $('fontColorHex')?.addEventListener('change', (e) => {
      const val = e.target.value.trim();
      if (!val) {
        applyCustomFontColor('');
        return;
      }
      const withHash = val.startsWith('#') ? val : `#${val}`;
      if (hexToRgb(withHash)) {
        state.ui.fontPattern = 'custom';
        applyCustomFontColor(withHash);
      }
    });

    $('fontColorHue')?.addEventListener('input', (e) => {
      const hue = Number(e.target.value);
      const hex = hslToHex(hue, 92, 68);
      state.ui.fontPattern = 'custom';
      applyCustomFontColor(hex, hue);
    });

    $('resetFontColorBtn')?.addEventListener('click', () => {
      state.ui.fontPattern = 'auto';
      applyCustomFontColor('');
    });
  }

  if ($('fontStyleSel')) $('fontStyleSel').value = state.ui.fontStyle || 'sans';
  if ($('italicTextChk')) $('italicTextChk').checked = Boolean(state.ui.fontItalic);
  if ($('fontColorHex')) $('fontColorHex').value = state.ui.fontColor || '';
  if ($('fontColorPicker') && state.ui.fontColor) $('fontColorPicker').value = state.ui.fontColor;
  if ($('fontColorHue') && typeof state.ui.fontHue === 'number') $('fontColorHue').value = String(state.ui.fontHue);
  syncFontPatternButtons();
}

function applyUiSettings() {
  const ui = state.ui;
  const root = document.documentElement;
  root.setAttribute('data-theme', ui.theme || 'nuit-ardoise');
  root.style.setProperty('--ui-scale', String((ui.scale || 100) / 100));
  root.style.setProperty('--font-size', `${ui.fontSize || 15}px`);
  root.style.setProperty('--code-size', `${Math.max(12, (ui.fontSize || 15) - 1)}px`);

  const fStyle = FONT_STYLES[ui.fontStyle] || FONT_STYLES.sans;
  root.style.setProperty('--font-sans', fStyle.sans);
  root.style.setProperty('--font-mono', fStyle.mono);
  root.style.setProperty('--ui-font-weight', fStyle.weight);
  root.style.setProperty('--ui-font-style', ui.fontItalic ? 'italic' : fStyle.style);
  root.style.setProperty('--ui-letter-spacing', fStyle.letterSpacing);
  root.style.setProperty('--ui-line-height', fStyle.lineHeight);
  root.classList.toggle('ui-italic-text', Boolean(ui.fontItalic));

  const patternObj = FONT_COLOR_PATTERNS.find((p) => p.id === (ui.fontPattern || 'auto')) || FONT_COLOR_PATTERNS[0];
  patternObj.apply(root);

  if (ui.fontColor && hexToRgb(ui.fontColor)) {
    const rgb = hexToRgb(ui.fontColor);
    root.style.setProperty('--tx', ui.fontColor);
    root.style.setProperty('--tx2', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.78)`);
  }

  if ($('themeSel')) $('themeSel').value = ui.theme || 'nuit-ardoise';
  if ($('scaleRange')) $('scaleRange').value = String(ui.scale || 100);
  if ($('scaleVal')) $('scaleVal').textContent = `${ui.scale || 100}%`;
  if ($('fontRange')) $('fontRange').value = String(ui.fontSize || 15);
  if ($('fontVal')) $('fontVal').textContent = `${ui.fontSize || 15}px`;
  if ($('examChk')) $('examChk').checked = Boolean(ui.examMode);

  ensureFontCustomizerControls();
  syncTimerVisibility();
}

function updateHeaderStats() {
  const info = getLevelInfo(state.xp);
  if ($('lvlDisp')) $('lvlDisp').textContent = String(info.level);
  if ($('xpDisp')) $('xpDisp').textContent = `${state.xp} XP`;
  if ($('scoreDisp')) $('scoreDisp').textContent = `${state.scoreOk} / ${state.scoreTotal}`;
  if ($('streakDisp')) $('streakDisp').textContent = `${state.streak} 🔥`;
}

function awardPoints(pts, isCorrect, countInScore = true) {
  if (countInScore) {
    state.scoreTotal += 1;
    if (isCorrect) {
      state.scoreOk += 1;
      state.streak += 1;
    } else {
      state.streak = 0;
    }
  }
  if (isCorrect && pts > 0) {
    state.xp += pts;
  }
  updateHeaderStats();
  saveState();
}

function syncTimerVisibility() {
  const pill = $('timerPill');
  if (!pill) return;
  if (state.ui.examMode && state.activeTab === 'sql') {
    pill.classList.remove('hidden');
    startQuestionTimer();
  } else {
    pill.classList.add('hidden');
    stopQuestionTimer();
  }
}

function startQuestionTimer() {
  stopQuestionTimer();
  timerLeft = 90;
  renderTimer();
  timerInterval = setInterval(() => {
    timerLeft -= 1;
    renderTimer();
    if (timerLeft <= 0) {
      stopQuestionTimer();
      const fb = $('fbBox');
      if (fb) {
        fb.className = 'fb ko';
        fb.classList.remove('hidden');
        fb.innerHTML = `<strong>⏱️ Temps écoulé !</strong> Clique sur <em>Régénérer une question</em> pour continuer.`;
      }
    }
  }, 1000);
}

function stopQuestionTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function renderTimer() {
  const pill = $('timerPill');
  if (!pill) return;
  const mins = String(Math.floor(timerLeft / 60)).padStart(2, '0');
  const secs = String(timerLeft % 60).padStart(2, '0');
  pill.textContent = `⏱️ ${mins}:${secs}`;
}

function applySidebarState() {
  const sb = $('leftSidebar');
  const btn = $('sbToggleBtn');
  if (!sb || !btn) return;
  sb.classList.toggle('collapsed', Boolean(state.sidebarCollapsed));
  btn.textContent = state.sidebarCollapsed ? '»' : '«';
  btn.setAttribute('aria-expanded', String(!state.sidebarCollapsed));
}

function setActiveTab(tabName) {
  state.activeTab = tabName;
  saveState();

  const views = {
    sql: $('sqlView'),
    ddl: $('ddlView'),
    model: $('modelView'),
    course: $('courseView'),
    code: $('codeView'),
    wamp: $('wampView')
  };
  Object.entries(views).forEach(([key, el]) => {
    if (el) el.classList.toggle('hidden', key !== tabName);
  });

  const filterBoxes = {
    sql: $('sqlFiltersBox'),
    ddl: $('ddlFiltersBox'),
    model: $('modelFiltersBox'),
    course: $('courseFiltersBox'),
    code: $('codeFiltersBox'),
    wamp: $('wampFiltersBox')
  };
  Object.entries(filterBoxes).forEach(([key, el]) => {
    if (el) el.classList.toggle('hidden', key !== tabName);
  });

  $('tabSqlBtn')?.classList.toggle('active', tabName === 'sql');
  $('tabDdlBtn')?.classList.toggle('active', tabName === 'ddl');
  $('tabModelBtn')?.classList.toggle('active', tabName === 'model');
  $('tabCourseBtn')?.classList.toggle('active', tabName === 'course');
  $('tabWampBtn')?.classList.toggle('active', tabName === 'wamp');

  document.querySelectorAll('#allDomainsNav .domain-btn[data-cdom]').forEach((btn) => {
    btn.classList.toggle('active', tabName === 'code' && btn.dataset.cdom === state.activeCodeDomain);
  });

  $('miniCourseBtn')?.classList.toggle('active', tabName === 'course');
  $('miniSqlBtn')?.classList.toggle('active', tabName === 'sql');
  $('miniCodeBtn')?.classList.toggle('active', tabName === 'code');
  $('miniDdlBtn')?.classList.toggle('active', tabName === 'ddl');
  $('miniModelBtn')?.classList.toggle('active', tabName === 'model');
  $('miniWampBtn')?.classList.toggle('active', tabName === 'wamp');

  if (tabName === 'sql') {
    if (!currentQ) pickSqlQuestion();
    renderSchema();
  } else if (tabName === 'ddl') {
    if (!currentDdl) pickDdlQuestion();
    renderDdlLiveTable();
  } else if (tabName === 'model') {
    renderModelView();
  } else if (tabName === 'course') {
    renderCourseView();
  } else if (tabName === 'code') {
    if (!currentCodeQ) pickCodeQuestion();
    renderCodeReference();
  } else if (tabName === 'wamp') {
    renderWampView();
  }

  syncTimerVisibility();
}

function renderSchema() {
  const body = $('schemaBody');
  if (!body) return;
  const restoreBtn = $('restoreDbBtn');
  if (restoreBtn) {
    restoreBtn.classList.toggle('hidden', !customSchemaActive);
  }
  if (state.schemaCollapsed) {
    body.innerHTML = `<p style="font-size:.8rem;color:var(--tx2);">Schéma replié. Clique sur <strong>Déplier</strong> pour afficher les tables.</p>`;
    return;
  }

  const tables = schema.tables || {};
  body.innerHTML = Object.entries(tables).map(([tName, tbl], idx) => {
    const cls = idx % 3 === 1 ? 'c-mes' : idx % 3 === 2 ? 'c-mnd' : '';
    const colsDesc = (tbl.cols || []).map((c) => `${c} (${(tbl.types && tbl.types[c]) || 'TEXT'})`).join(', ');
    const pkHtml = tbl.pk ? `<span class="key-tag">PK: ${escapeHtml(tbl.pk)}</span>` : '';
    const fkHtml = Object.keys(tbl.fk || {}).map((k) => `<span class="key-tag fk">FK: ${escapeHtml(k)}</span>`).join(' ');
    const headers = (tbl.cols || []).map((c) => `<th>${escapeHtml(c)}</th>`).join('');
    const rowsHtml = (tbl.rows || []).map((r) => {
      const tds = (tbl.cols || []).map((c) => {
        const val = r[c];
        if (val === null || val === undefined) return `<td style="color:var(--tx2);">NULL</td>`;
        if (typeof val === 'number') return `<td class="mono" style="color:var(--warn);">${val}</td>`;
        return `<td class="mono" style="color:var(--ok);">'${escapeHtml(val)}'</td>`;
      }).join('');
      return `<tr>${tds}</tr>`;
    }).join('');

    return `
      <div class="tbl-card ${cls}">
        <div class="flex-bt">
          <strong>${escapeHtml(tName)}</strong>
          <div class="row">${pkHtml} ${fkHtml}</div>
        </div>
        <div class="meta mono">${escapeHtml(colsDesc)}</div>
        <div class="tbl-wrap">
          <table>
            <thead><tr>${headers}</tr></thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>
    `;
  }).join('');
}

function insertAtCursor(textarea, snippet) {
  if (!textarea) return;
  const start = textarea.selectionStart ?? textarea.value.length;
  const end = textarea.selectionEnd ?? textarea.value.length;
  const before = textarea.value.slice(0, start);
  const after = textarea.value.slice(end);
  const needsSpaceBefore = before.length > 0 && !/\s$/.test(before);
  const inserted = `${needsSpaceBefore ? ' ' : ''}${snippet} `;
  const maxLen = Number(textarea.getAttribute('maxlength')) || MAX_CODE_LEN;
  textarea.value = `${before}${inserted}${after}`.slice(0, maxLen);
  textarea.focus();
  const pos = Math.min(textarea.value.length, start + inserted.length);
  textarea.setSelectionRange(pos, pos);
}

function renderKeywordBar(containerId, list, targetId) {
  const bar = $(containerId);
  if (!bar) return;
  bar.innerHTML = list.map((kw) => `<button type="button" class="kw" data-kw="${escapeHtml(kw)}">${escapeHtml(kw)}</button>`).join('');
  bar.querySelectorAll('.kw').forEach((btn) => {
    btn.addEventListener('click', () => insertAtCursor($(targetId), btn.dataset.kw));
  });
}

function getFilteredSqlTemplates() {
  return SQL_TEMPLATES.filter((q) => {
    const diffOk = state.diff === 'Toutes' || q.diff === state.diff;
    const conceptOk = state.concept === 'Toutes' || q.concept === state.concept;
    return diffOk && conceptOk;
  });
}

function formatProviderBadge(provider) {
  if (provider === 'gemini') return 'Gemini';
  if (provider === 'cloudflare') return 'Workers AI';
  return 'Local';
}

function applySqlQuestionToUi(q, providerLabel = 'Local') {
  currentQ = q;
  if ($('bConcept')) $('bConcept').textContent = q.concept;
  if ($('bDiff')) $('bDiff').textContent = q.diff;
  if ($('bEngine')) $('bEngine').textContent = providerLabel;
  if ($('promptBox')) $('promptBox').textContent = q.prompt;
  if ($('hintBox')) {
    $('hintBox').textContent = q.hint;
    $('hintBox').classList.add('hidden');
  }
  const solved = state.solvedIds.includes(q.id);
  if ($('statusLbl')) {
    $('statusLbl').textContent = solved ? '✅ Déjà résolu' : 'À résoudre';
    $('statusLbl').style.color = solved ? 'var(--ok)' : 'var(--tx2)';
  }
  if ($('fbBox')) {
    $('fbBox').className = 'hidden';
    $('fbBox').innerHTML = '';
  }
  if (state.ui.examMode && state.activeTab === 'sql') {
    startQuestionTimer();
  }
}

function pickLocalSqlQuestion() {
  const pool = getFilteredSqlTemplates();
  const list = pool.length ? pool : SQL_TEMPLATES;
  const candidates = list.filter((item) => !currentQ || item.id !== currentQ.id);
  const picked = (candidates.length ? candidates : list)[Math.floor(Math.random() * (candidates.length ? candidates.length : list.length))];
  applySqlQuestionToUi(picked, 'Local');
}

async function fetchRemoteExercise(payload) {
  const resp = await fetch(`${WORKER_BASE_URL}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(20_000)
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data?.exercise) {
    throw new Error(data?.error || `HTTP ${resp.status}`);
  }
  return data;
}

function buildSqlTokensFromSolution(sql) {
  const upper = String(sql || '').toUpperCase();
  const tokens = [];
  for (const kw of ['SELECT', 'FROM', 'WHERE', 'ORDER BY', 'GROUP BY', 'HAVING', 'JOIN', 'INSERT INTO', 'UPDATE', 'DELETE FROM']) {
    if (upper.includes(kw)) tokens.push(kw);
  }
  return tokens.length ? tokens : ['SELECT', 'FROM'];
}

async function pickSqlQuestion() {
  const seq = ++sqlGenSeq;
  if (!currentQ) {
    pickLocalSqlQuestion();
  }

  const regenIcon = $('regenIcon');
  if (regenIcon) regenIcon.classList.add('spin');

  try {
    const data = await fetchRemoteExercise({
      type: 'sql',
      diff: state.diff,
      concept: state.concept
    });
    if (seq !== sqlGenSeq) return;
    const ex = data.exercise;
    const firstWord = (String(ex.solution || '').trim().split(/\s+/)[0] || 'SELECT').toUpperCase();
    const mapped = {
      id: `ai_sql_${Date.now()}_${seq}`,
      concept: ex.concept || (state.concept !== 'Toutes' ? state.concept : 'SELECT'),
      diff: ex.diff || (state.diff !== 'Toutes' ? state.diff : 'Intermédiaire'),
      xp: 35,
      startVerb: firstWord,
      prompt: ex.prompt,
      hint: ex.hint,
      requiredTokens: buildSqlTokensFromSolution(ex.solution),
      solutions: [ex.solution],
      explanation: `Exercice généré via ${formatProviderBadge(data.provider)}.`
    };
    aiAvailable = true;
    applySqlQuestionToUi(mapped, formatProviderBadge(data.provider));
  } catch {
    if (seq !== sqlGenSeq) return;
    pickLocalSqlQuestion();
  } finally {
    if (seq === sqlGenSeq && regenIcon) regenIcon.classList.remove('spin');
  }
}

function normalizeSql(sql) {
  return sql.replace(/\s+/g, ' ').replace(/;\s*$/, '').trim().toUpperCase();
}

function evaluateSqlAnswer(userSql, tpl) {
  const clean = userSql.trim();
  if (!clean) {
    return { ok: false, message: 'Écris une requête SQL avant de valider.' };
  }
  const norm = normalizeSql(clean);
  const expectedNorms = (tpl.solutions || []).map(normalizeSql);
  if (expectedNorms.includes(norm)) {
    return { ok: true, message: 'Requête exacte ! Bien joué.' };
  }
  const requiredTokens = tpl.requiredTokens || [];
  const missing = requiredTokens.filter((tok) => !norm.includes(tok.toUpperCase()));
  if (missing.length === 0 && norm.startsWith(tpl.startVerb || 'SELECT')) {
    return { ok: true, message: 'Requête valide et conforme à l’attendu !' };
  }
  return {
    ok: false,
    message: missing.length
      ? `Vérifie la structure attendue (éléments clés : ${missing.join(', ')}).`
      : 'La requête ne correspond pas encore à l’attendu de cet exercice.'
  };
}

function handleValidateSql() {
  if (!currentQ) return;
  const editor = $('editor');
  const fb = $('fbBox');
  if (!editor || !fb) return;

  const res = evaluateSqlAnswer(editor.value, currentQ);
  const firstTime = !state.solvedIds.includes(currentQ.id);
  const bonus = state.ui.examMode && timerLeft > 0 ? 10 : 0;
  const gained = res.ok && firstTime ? (currentQ.xp || 25) + bonus : 0;

  if (res.ok && firstTime) {
    state.solvedIds.push(currentQ.id);
    if ($('statusLbl')) {
      $('statusLbl').textContent = '✅ Déjà résolu';
      $('statusLbl').style.color = 'var(--ok)';
    }
  }
  awardPoints(gained, res.ok, !res.ok || firstTime);

  fb.className = `fb ${res.ok ? 'ok' : 'ko'}`;
  fb.classList.remove('hidden');
  const xpBadge = res.ok
    ? `<span class="pill ai">${firstTime ? `+${gained} XP` : 'XP déjà obtenue'}</span>`
    : '';
  fb.innerHTML = `
    <div class="flex-bt">
      <strong>${res.ok ? '✅ Validé' : '❌ À revoir'} — ${escapeHtml(res.message)}</strong>
      ${xpBadge}
    </div>
    <p class="res-note">${escapeHtml(currentQ.explanation || '')}</p>
  `;
}

function handleShowSqlSolution() {
  if (!currentQ || !$('fbBox')) return;
  const sol = (currentQ.solutions && currentQ.solutions[0]) || '';
  $('fbBox').className = 'fb info';
  $('fbBox').classList.remove('hidden');
  $('fbBox').innerHTML = `
    <strong>💡 Solution de référence</strong>
    <pre class="sol-pre">${highlightSqlTokens(sol)}</pre>
    <p class="res-note">${escapeHtml(currentQ.explanation || '')}</p>
  `;
}

function getFilteredDdlExercises() {
  if (state.ddlCat === 'Toutes') return DDL_EXERCISES;
  return DDL_EXERCISES.filter((ex) => ex.cat === state.ddlCat);
}

function pickDdlQuestion() {
  const pool = getFilteredDdlExercises();
  const list = pool.length ? pool : DDL_EXERCISES;
  const candidates = list.filter((ex) => !currentDdl || ex.id !== currentDdl.id);
  currentDdl = (candidates.length ? candidates : list)[Math.floor(Math.random() * (candidates.length ? candidates.length : list.length))];

  if ($('ddlCatPill')) $('ddlCatPill').textContent = currentDdl.cat;
  if ($('ddlDiffPill')) $('ddlDiffPill').textContent = currentDdl.diff;
  if ($('ddlPrompt')) $('ddlPrompt').textContent = currentDdl.prompt;
  if ($('ddlHintBox')) {
    $('ddlHintBox').textContent = currentDdl.hint;
    $('ddlHintBox').classList.add('hidden');
  }
  if ($('ddlStatusLbl')) {
    const done = state.solvedDdlIds.includes(currentDdl.id);
    $('ddlStatusLbl').textContent = done ? '✅ Déjà validé' : 'À exécuter';
    $('ddlStatusLbl').style.color = done ? 'var(--ok)' : 'var(--tx2)';
  }
  if ($('ddlFbBox')) {
    $('ddlFbBox').className = 'hidden';
    $('ddlFbBox').innerHTML = '';
  }
  renderDdlLiveTable();
}

function renderDdlLiveTable(modified = false) {
  if (!currentDdl) return;
  if ($('ddlStateTag')) {
    $('ddlStateTag').textContent = modified ? 'Après modification' : 'Avant modification';
    $('ddlStateTag').className = modified ? 'pill ai' : 'pill';
  }
  if ($('ddlTableDesc')) {
    $('ddlTableDesc').textContent = currentDdl.tableDesc || '';
  }
  const wrap = $('ddlLiveTableWrap');
  if (!wrap) return;
  const cols = currentDdl.cols || ['colonne', 'type', 'contrainte'];
  const rows = modified && currentDdl.afterRows ? currentDdl.afterRows : (currentDdl.beforeRows || []);
  wrap.innerHTML = `
    <table>
      <thead><tr>${cols.map((c) => `<th>${escapeHtml(c)}</th>`).join('')}</tr></thead>
      <tbody>
        ${rows.map((r) => `<tr>${cols.map((c) => `<td class="mono">${escapeHtml(r[c] ?? '')}</td>`).join('')}</tr>`).join('')}
      </tbody>
    </table>
  `;
}

function handleValidateDdl() {
  if (!currentDdl || !$('ddlEditor') || !$('ddlFbBox')) return;
  const raw = $('ddlEditor').value.trim();
  if (!raw) {
    $('ddlFbBox').className = 'fb ko';
    $('ddlFbBox').classList.remove('hidden');
    $('ddlFbBox').innerHTML = `<strong>⚠️ Saisis une instruction SQL DDL/DML avant de valider.</strong>`;
    return;
  }
  const norm = normalizeSql(raw);
  const ok = (currentDdl.requiredTokens || []).every((t) => norm.includes(t.toUpperCase()));
  const first = !state.solvedDdlIds.includes(currentDdl.id);
  const pts = ok && first ? (currentDdl.xp || 30) : 0;

  if (ok && first) {
    state.solvedDdlIds.push(currentDdl.id);
    if ($('ddlStatusLbl')) {
      $('ddlStatusLbl').textContent = '✅ Déjà validé';
      $('ddlStatusLbl').style.color = 'var(--ok)';
    }
  }
  awardPoints(pts, ok, !ok || first);
  renderDdlLiveTable(ok);

  $('ddlFbBox').className = `fb ${ok ? 'ok' : 'ko'}`;
  $('ddlFbBox').classList.remove('hidden');
  const xpBadge = ok
    ? `<span class="pill ai">${first ? `+${pts} XP` : 'XP déjà obtenue'}</span>`
    : '';
  $('ddlFbBox').innerHTML = `
    <div class="flex-bt">
      <strong>${ok ? '✅ Structure / donnée mise à jour !' : '❌ Instruction incomplète'}</strong>
      ${xpBadge}
    </div>
    <p class="res-note">${escapeHtml(currentDdl.explanation || '')}</p>
  `;
}

function populateScenarioSelect() {
  const sel = $('scenarioSel');
  if (!sel) return;
  sel.innerHTML = MODEL_SCENARIOS.map((sc) => `<option value="${escapeHtml(sc.id)}">${escapeHtml(sc.title)}</option>`).join('');
  sel.value = state.scenarioId;
}

function getActiveScenario() {
  return MODEL_SCENARIOS.find((s) => s.id === state.scenarioId) || MODEL_SCENARIOS[0];
}

function renderBadges() {
  const list = $('badgeList');
  const count = $('badgeCount');
  if (!list) return;
  const unlocked = state.badges || [];
  if (count) count.textContent = `${unlocked.length} / ${BADGES.length}`;
  list.innerHTML = BADGES.map((b) => {
    const isOk = unlocked.includes(b.id);
    return `<span class="bdg ${isOk ? 'unlocked' : ''}" title="${escapeHtml(b.desc)}">${isOk ? '🏅' : '🔒'} ${escapeHtml(b.name)}</span>`;
  }).join('');
}

function renderMcdSvg(sc) {
  const box = $('mcdSvgBox');
  if (!box) return;
  const e1 = sc.mcd.entities[0];
  const e2 = sc.mcd.entities[1];
  const rel = sc.mcd.relation;
  box.innerHTML = `
    <svg viewBox="0 0 560 175" role="img" aria-label="Diagramme MCD">
      <rect x="18" y="24" width="165" height="125" rx="8" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/>
      <line x1="18" y1="54" x2="183" y2="54" stroke="#38bdf8" stroke-width="1.5"/>
      <text x="100" y="43" text-anchor="middle" fill="#38bdf8" font-size="13" font-weight="bold">${escapeHtml(e1.name)}</text>
      ${e1.attrs.map((a, idx) => `<text x="28" y="${74 + idx * 20}" fill="${idx === 0 ? '#fbbf24' : '#e2e8f0'}" font-size="11" text-decoration="${idx === 0 ? 'underline' : 'none'}">${escapeHtml(a)}</text>`).join('')}

      <line x1="183" y1="86" x2="235" y2="86" stroke="#94a3b8" stroke-width="2"/>
      <text x="208" y="76" text-anchor="middle" fill="#cbd5e1" font-size="11">${escapeHtml(rel.card1)}</text>

      <polygon points="280,46 335,86 280,126 225,86" fill="#1e1b4b" stroke="#818cf8" stroke-width="2"/>
      <text x="280" y="90" text-anchor="middle" fill="#c7d2fe" font-size="12" font-weight="bold">${escapeHtml(rel.name)}</text>

      <line x1="335" y1="86" x2="385" y2="86" stroke="#94a3b8" stroke-width="2"/>
      <text x="360" y="76" text-anchor="middle" fill="#cbd5e1" font-size="11">${escapeHtml(rel.card2)}</text>

      <rect x="385" y="24" width="157" height="125" rx="8" fill="#0f172a" stroke="#4ade80" stroke-width="2"/>
      <line x1="385" y1="54" x2="542" y2="54" stroke="#4ade80" stroke-width="1.5"/>
      <text x="463" y="43" text-anchor="middle" fill="#4ade80" font-size="13" font-weight="bold">${escapeHtml(e2.name)}</text>
      ${e2.attrs.map((a, idx) => `<text x="395" y="${74 + idx * 20}" fill="${idx === 0 ? '#fbbf24' : '#e2e8f0'}" font-size="11" text-decoration="${idx === 0 ? 'underline' : 'none'}">${escapeHtml(a)}</text>`).join('')}
    </svg>
  `;
}

function renderModelView() {
  const sc = getActiveScenario();
  if ($('mThemeTag')) $('mThemeTag').textContent = sc.theme;
  if ($('mBrief')) $('mBrief').textContent = sc.brief;
  renderMcdSvg(sc);
  renderBadges();

  const step = state.modelStep || 1;
  [$('st1'), $('st2'), $('st3')].forEach((el, idx) => {
    if (!el) return;
    const sNum = idx + 1;
    el.classList.toggle('active', sNum === step);
    el.classList.toggle('done', sNum < step);
  });

  const container = $('mStepContainer');
  if (!container) return;

  if (step === 1) {
    container.innerHTML = `
      ${sc.step1Questions.map((q, i) => {
        const picked = state.mStep1Answers[i];
        return `
          <div class="card-q">
            <strong>${i + 1}. ${escapeHtml(q.q)}</strong>
            <div class="opt-row">
              ${q.options.map((opt, oIdx) => `
                <button type="button" class="opt-btn ${picked === oIdx ? 'sel' : ''}" data-qidx="${i}" data-oidx="${oIdx}">${escapeHtml(opt)}</button>
              `).join('')}
            </div>
          </div>
        `;
      }).join('')}
      <button type="button" id="checkStep1Btn" class="btn btn-primary">Valider l'étape 1 →</button>
    `;

    container.querySelectorAll('.opt-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.mStep1Answers[Number(btn.dataset.qidx)] = Number(btn.dataset.oidx);
        saveState();
        renderModelView();
      });
    });

    $('checkStep1Btn')?.addEventListener('click', () => {
      const allGood = sc.step1Questions.every((q, i) => state.mStep1Answers[i] === q.answer);
      const fb = $('mFbBox');
      if (!allGood) {
        if (fb) {
          fb.className = 'fb ko';
          fb.classList.remove('hidden');
          fb.innerHTML = `<strong>❌ Vérifie les cardinalités et clés étrangères.</strong>`;
        }
        awardPoints(0, false, true);
        return;
      }
      const stepKey = `${sc.id}_s1`;
      const first = !state.solvedModelSteps.includes(stepKey);
      if (first) state.solvedModelSteps.push(stepKey);
      if (!state.badges.includes('mcd_pro')) state.badges.push('mcd_pro');
      awardPoints(first ? 25 : 0, true, first);
      state.modelStep = 2;
      saveState();
      renderModelView();
    });
  } else if (step === 2) {
    container.innerHTML = `
      <div class="card-q">
        <p style="font-size:.84rem;color:var(--tx2);margin-bottom:8px;">Rédige le MLD relationnel attendu (ex: <span class="mono">Livre(<u>id_livre</u>, titre, #id_auteur)</span>) :</p>
        <div class="mld-line">${escapeHtml(sc.mldHint)}</div>
        <textarea id="mldInput" style="min-height:110px;" placeholder="Écris les relations du MLD...">${escapeHtml(state.mStep2Text || '')}</textarea>
      </div>
      <div class="row">
        <button type="button" id="backStep1Btn" class="btn">← Étape 1</button>
        <button type="button" id="checkStep2Btn" class="btn btn-primary">Valider le MLD →</button>
      </div>
    `;
    $('backStep1Btn')?.addEventListener('click', () => {
      state.modelStep = 1;
      saveState();
      renderModelView();
    });
    $('checkStep2Btn')?.addEventListener('click', () => {
      const txt = ($('mldInput')?.value || '').trim();
      state.mStep2Text = txt;
      const ok = txt.length >= 12;
      const stepKey = `${sc.id}_s2`;
      const first = ok && !state.solvedModelSteps.includes(stepKey);
      if (first) state.solvedModelSteps.push(stepKey);
      awardPoints(first ? 25 : 0, ok, !ok || first);
      if (ok) {
        if (!state.badges.includes('mld_architect')) state.badges.push('mld_architect');
        state.modelStep = 3;
      }
      saveState();
      renderModelView();
    });
  } else {
    container.innerHTML = `
      <div class="card-q">
        <p style="font-size:.84rem;color:var(--tx2);margin-bottom:8px;">Écris les instructions <span class="mono">CREATE TABLE</span> correspondant au MLD :</p>
        <textarea id="mSqlInput" style="min-height:140px;" placeholder="CREATE TABLE ...">${escapeHtml(state.mStep3Text || sc.sqlStarter || '')}</textarea>
      </div>
      <div class="row">
        <button type="button" id="backStep2Btn" class="btn">← Étape 2</button>
        <button type="button" id="checkStep3Btn" class="btn btn-ok">Terminer le scénario ✅</button>
      </div>
    `;
    $('backStep2Btn')?.addEventListener('click', () => {
      state.modelStep = 2;
      saveState();
      renderModelView();
    });
    $('checkStep3Btn')?.addEventListener('click', () => {
      const sqlTxt = ($('mSqlInput')?.value || '').trim();
      state.mStep3Text = sqlTxt;
      const ok = /CREATE\s+TABLE/i.test(sqlTxt);
      const stepKey = `${sc.id}_s3`;
      const first = ok && !state.solvedModelSteps.includes(stepKey);
      if (first) state.solvedModelSteps.push(stepKey);
      awardPoints(first ? 35 : 0, ok, !ok || first);
      if (ok && !state.badges.includes('ddl_builder')) state.badges.push('ddl_builder');
      saveState();
      const fb = $('mFbBox');
      if (fb) {
        fb.className = `fb ${ok ? 'ok' : 'ko'}`;
        fb.classList.remove('hidden');
        fb.innerHTML = ok
          ? `<strong>🏆 Scénario complété !</strong> ${first ? ' (+35 XP)' : ' (XP déjà obtenue)'} Tu peux passer au scénario suivant dans la barre latérale.`
          : `<strong>❌ Ajoute au moins une instruction CREATE TABLE valide.</strong>`;
      }
      renderBadges();
    });
  }
}

function renderCourseView() {
  const box = $('courseCardsBox');
  if (!box) return;
  const lvl = state.courseLevel || 'Débutant';
  const dom = state.courseDomain || 'ALL';

  if ($('courseLvlSel')) $('courseLvlSel').value = lvl;
  if ($('courseDomainSel')) $('courseDomainSel').value = dom;
  if ($('courseTopDomSel')) $('courseTopDomSel').value = dom;

  document.querySelectorAll('.lvl-btn[data-clvl]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.clvl === lvl);
  });

  const filtered = COURSE_LESSONS.filter((l) => {
    const domOk = dom === 'ALL' || l.domain === dom;
    const lvlOk = !l.level || l.level === lvl;
    return domOk && lvlOk;
  });

  const items = filtered.length ? filtered : COURSE_LESSONS.filter((l) => dom === 'ALL' || l.domain === dom);

  box.innerHTML = `
    <div class="course-grid">
      ${items.map((les) => `
        <article class="lesson-card">
          <div class="flex-bt">
            <span class="pill">${escapeHtml(les.domainLabel || les.domain)}</span>
            <span class="pill ai">${escapeHtml(les.level || lvl)}</span>
          </div>
          <strong style="font-size:1rem;">${escapeHtml(les.title)}</strong>
          <p style="font-size:.84rem;color:var(--tx2);margin:0;">${escapeHtml(les.summary || '')}</p>
          ${(les.points || []).map((pt) => `<div class="lesson-point">${escapeHtml(pt)}</div>`).join('')}
          ${les.codeExample ? `<pre class="sol-pre"><code>${escapeHtml(les.codeExample)}</code></pre>` : ''}
        </article>
      `).join('')}
    </div>
  `;
}

function getFilteredCodeTemplates() {
  return CODE_TEMPLATES.filter((t) => {
    const domOk = t.domain === state.activeCodeDomain;
    const diffOk = state.codeDiff === 'Toutes' || t.diff === state.codeDiff;
    return domOk && diffOk;
  });
}

function applyCodeQuestionToUi(q, providerLabel = 'Local') {
  currentCodeQ = q;
  const domMeta = CODE_DOMAINS[state.activeCodeDomain] || { label: state.activeCodeDomain };
  if ($('cDomPill')) $('cDomPill').textContent = domMeta.label;
  if ($('cDiffPill')) $('cDiffPill').textContent = q.diff;
  if ($('cEnginePill')) $('cEnginePill').textContent = providerLabel;
  if ($('codePromptBox')) $('codePromptBox').textContent = q.prompt;
  if ($('codeHintBox')) {
    $('codeHintBox').textContent = q.hint;
    $('codeHintBox').classList.add('hidden');
  }
  if ($('codeStatusLbl')) {
    const done = state.solvedCodeIds.includes(q.id);
    $('codeStatusLbl').textContent = done ? '✅ Déjà validé' : 'À résoudre';
    $('codeStatusLbl').style.color = done ? 'var(--ok)' : 'var(--tx2)';
  }
  if ($('codeFbBox')) {
    $('codeFbBox').className = 'hidden';
    $('codeFbBox').innerHTML = '';
  }

  renderKeywordBar('codeKwBar', CODE_KEYWORDS_BY_DOMAIN[state.activeCodeDomain] || ['function', 'return'], 'codeEditor');
  renderCodeReference();
}

function pickLocalCodeQuestion() {
  const pool = getFilteredCodeTemplates();
  const domainFallback = CODE_TEMPLATES.filter((t) => t.domain === state.activeCodeDomain);
  const list = pool.length ? pool : (domainFallback.length ? domainFallback : CODE_TEMPLATES);
  const candidates = list.filter((item) => !currentCodeQ || item.id !== currentCodeQ.id);
  const picked = (candidates.length ? candidates : list)[Math.floor(Math.random() * (candidates.length ? candidates.length : list.length))];
  applyCodeQuestionToUi(picked, 'Local');
}

async function pickCodeQuestion() {
  const seq = ++codeGenSeq;
  if (!currentCodeQ || currentCodeQ.domain !== state.activeCodeDomain) {
    pickLocalCodeQuestion();
  }

  const regenIcon = $('regenCodeIcon');
  if (regenIcon) regenIcon.classList.add('spin');

  try {
    const data = await fetchRemoteExercise({
      type: 'code',
      diff: state.codeDiff,
      domain: state.activeCodeDomain
    });
    if (seq !== codeGenSeq) return;
    const ex = data.exercise;
    const mapped = {
      id: `ai_code_${Date.now()}_${seq}`,
      domain: state.activeCodeDomain,
      diff: ex.diff || (state.codeDiff !== 'Toutes' ? state.codeDiff : 'Intermédiaire'),
      xp: 35,
      prompt: ex.prompt,
      hint: ex.hint,
      requiredTokens: Array.isArray(ex.keywords) && ex.keywords.length ? ex.keywords : ['return'],
      solution: ex.solution,
      memo: (CODE_KEYWORDS_BY_DOMAIN[state.activeCodeDomain] || []).join('\n'),
      explanation: `Exercice généré via ${formatProviderBadge(data.provider)}.`
    };
    aiAvailable = true;
    applyCodeQuestionToUi(mapped, formatProviderBadge(data.provider));
  } catch {
    if (seq !== codeGenSeq) return;
    pickLocalCodeQuestion();
  } finally {
    if (seq === codeGenSeq && regenIcon) regenIcon.classList.remove('spin');
  }
}

function renderCodeReference() {
  const refBody = $('codeRefBody');
  if (!refBody) return;
  const domMeta = CODE_DOMAINS[state.activeCodeDomain] || {};
  if ($('codeRefTitle')) $('codeRefTitle').textContent = `📘 Mémo — ${domMeta.label || state.activeCodeDomain}`;
  refBody.innerHTML = `
    <p style="font-size:.84rem;color:var(--tx2);margin-top:0;">${escapeHtml(domMeta.desc || 'Atelier pratique de programmation.')}</p>
    ${currentCodeQ && currentCodeQ.memo ? `<pre class="sol-pre"><code>${escapeHtml(currentCodeQ.memo)}</code></pre>` : ''}
  `;
}

function handleValidateCode() {
  if (!currentCodeQ || !$('codeEditor') || !$('codeFbBox')) return;
  const code = $('codeEditor').value.trim();
  if (!code) {
    $('codeFbBox').className = 'fb ko';
    $('codeFbBox').classList.remove('hidden');
    $('codeFbBox').innerHTML = `<strong>⚠️ Écris du code avant de valider.</strong>`;
    return;
  }
  const upper = code.toUpperCase();
  const required = currentCodeQ.requiredTokens || [];
  const missing = required.filter((tok) => !upper.includes(tok.toUpperCase()));
  const ok = missing.length === 0;
  const first = !state.solvedCodeIds.includes(currentCodeQ.id);
  const pts = ok && first ? (currentCodeQ.xp || 25) : 0;

  if (ok && first) {
    state.solvedCodeIds.push(currentCodeQ.id);
    if (!state.badges.includes('polyglot_dev')) state.badges.push('polyglot_dev');
    if ($('codeStatusLbl')) {
      $('codeStatusLbl').textContent = '✅ Déjà validé';
      $('codeStatusLbl').style.color = 'var(--ok)';
    }
  }
  awardPoints(pts, ok, !ok || first);

  $('codeFbBox').className = `fb ${ok ? 'ok' : 'ko'}`;
  $('codeFbBox').classList.remove('hidden');
  const xpBadge = ok
    ? `<span class="pill ai">${first ? `+${pts} XP` : 'XP déjà obtenue'}</span>`
    : '';
  $('codeFbBox').innerHTML = `
    <div class="flex-bt">
      <strong>${ok ? '✅ Code validé !' : '❌ Éléments manquants'}</strong>
      ${xpBadge}
    </div>
    <p class="res-note">${ok ? escapeHtml(currentCodeQ.explanation || '') : `Vérifie la présence de : ${escapeHtml(missing.join(', '))}`}</p>
  `;
}

function handleShowCodeSolution() {
  if (!currentCodeQ || !$('codeFbBox')) return;
  $('codeFbBox').className = 'fb info';
  $('codeFbBox').classList.remove('hidden');
  $('codeFbBox').innerHTML = `
    <strong>💡 Exemple de solution</strong>
    <pre class="sol-pre"><code>${escapeHtml(currentCodeQ.solution || '')}</code></pre>
    <p class="res-note">${escapeHtml(currentCodeQ.explanation || '')}</p>
  `;
}

function getActiveWampDb() {
  const dbs = state.wamp.databases;
  if (!dbs[state.wamp.activeDb]) {
    state.wamp.activeDb = Object.keys(dbs)[0];
  }
  return dbs[state.wamp.activeDb];
}

function renderWampView() {
  const wamp = state.wamp;
  const db = getActiveWampDb();
  const dbNames = Object.keys(wamp.databases);

  if ($('wampMainLed')) $('wampMainLed').classList.toggle('warn', !wamp.running);
  if ($('sbWampLed')) $('sbWampLed').classList.toggle('warn', !wamp.running);
  if ($('sbWampDbLbl')) $('sbWampDbLbl').textContent = wamp.activeDb;
  if ($('wampDbCount')) $('wampDbCount').textContent = String(dbNames.length);
  if ($('pmaActiveDbPill')) $('pmaActiveDbPill').textContent = `BDD: ${wamp.activeDb}`;
  if ($('pmaActiveTblPill')) {
    if (wamp.activeTable && db.tables[wamp.activeTable]) {
      $('pmaActiveTblPill').textContent = `Table: ${wamp.activeTable}`;
      $('pmaActiveTblPill').classList.remove('hidden');
    } else {
      $('pmaActiveTblPill').classList.add('hidden');
    }
  }

  if ($('pmaTree')) {
    $('pmaTree').innerHTML = dbNames.map((dName) => {
      const isAct = dName === wamp.activeDb;
      const tNames = Object.keys(wamp.databases[dName].tables || {});
      return `
        <div>
          <div class="pma-tree-item ${isAct ? 'active' : ''}" data-wampdb="${escapeHtml(dName)}">
            <span>🗄️ <span class="mono">${escapeHtml(dName)}</span></span>
            <span class="pill">${tNames.length}</span>
          </div>
          ${isAct ? `
            <div class="pma-sub">
              ${tNames.map((t) => `
                <div class="pma-tree-item ${wamp.activeTable === t ? 'active' : ''}" data-wamptbl="${escapeHtml(t)}">
                  <span>📄 <span class="mono">${escapeHtml(t)}</span></span>
                </div>
              `).join('')}
            </div>
          ` : ''}
        </div>
      `;
    }).join('');

    $('pmaTree').querySelectorAll('[data-wampdb]').forEach((el) => {
      el.addEventListener('click', () => {
        wamp.activeDb = el.dataset.wampdb;
        const firstTbl = Object.keys(wamp.databases[wamp.activeDb].tables || {})[0] || '';
        wamp.activeTable = firstTbl;
        saveState();
        renderWampView();
      });
    });

    $('pmaTree').querySelectorAll('[data-wamptbl]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        wamp.activeTable = el.dataset.wamptbl;
        wamp.activeTab = 'browse';
        saveState();
        renderWampView();
      });
    });
  }

  document.querySelectorAll('.pma-tab').forEach((t) => {
    t.classList.toggle('active', t.dataset.pmatab === wamp.activeTab);
  });

  renderPmaPanel(db);
}

function renderPmaPanel(db) {
  const panel = $('pmaPanel');
  if (!panel) return;
  const tab = state.wamp.activeTab || 'overview';
  const tblNames = Object.keys(db.tables || {});
  const curTbl = db.tables[state.wamp.activeTable] || db.tables[tblNames[0]];

  if (tab === 'overview') {
    panel.innerHTML = `
      <div class="tbl-wrap" style="margin-bottom:14px;">
        <table>
          <thead><tr><th>Table</th><th>Clé primaire</th><th>Colonnes</th><th>Lignes</th></tr></thead>
          <tbody>
            ${tblNames.map((t) => {
              const info = db.tables[t];
              return `<tr>
                <td class="mono"><strong>${escapeHtml(t)}</strong></td>
                <td class="mono">${escapeHtml(info.pk || '—')}</td>
                <td class="mono">${escapeHtml((info.cols || []).join(', '))}</td>
                <td>${(info.rows || []).length}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
      <div class="card" style="background:var(--elev);">
        <strong style="font-size:.9rem;">➕ Créer une nouvelle table dans <span class="mono">${escapeHtml(state.wamp.activeDb)}</span></strong>
        <div class="row" style="margin-top:8px;">
          <input type="text" id="newTblName" class="wamp-in" placeholder="Nom de la table (ex: Produit)" style="max-width:240px;">
          <input type="text" id="newTblCols" class="wamp-in" placeholder="Colonnes séparées par virgule (ex: id, nom, prix)" style="max-width:340px;">
          <button type="button" id="createTblBtn" class="btn btn-ok">Créer la table</button>
        </div>
      </div>
    `;
    $('createTblBtn')?.addEventListener('click', () => {
      const tName = ($('newTblName')?.value || '').trim().replace(/[^a-zA-Z0-9_]/g, '_');
      const colsRaw = ($('newTblCols')?.value || '').split(',').map((s) => s.trim()).filter(Boolean);
      if (!tName || !colsRaw.length) return;
      db.tables[tName] = {
        cols: colsRaw,
        types: Object.fromEntries(colsRaw.map((c, idx) => [c, idx === 0 ? 'INT' : 'VARCHAR'])),
        pk: colsRaw[0],
        fk: {},
        rows: []
      };
      state.wamp.activeTable = tName;
      saveState();
      renderWampView();
    });
  } else if (tab === 'browse' && curTbl) {
    panel.innerHTML = `
      <div class="tbl-wrap">
        <table>
          <thead><tr>${curTbl.cols.map((c) => `<th>${escapeHtml(c)}</th>`).join('')}</tr></thead>
          <tbody>
            ${(curTbl.rows || []).map((r) => `<tr>${curTbl.cols.map((c) => `<td class="mono">${escapeHtml(r[c] ?? 'NULL')}</td>`).join('')}</tr>`).join('')}
          </tbody>
        </table>
      </div>
    `;
  } else if (tab === 'structure' && curTbl) {
    panel.innerHTML = `
      <div class="tbl-wrap">
        <table>
          <thead><tr><th>Colonne</th><th>Type</th><th>Clé</th></tr></thead>
          <tbody>
            ${curTbl.cols.map((c) => {
              const isPk = curTbl.pk === c;
              const fkRef = curTbl.fk && curTbl.fk[c];
              return `<tr>
                <td class="mono"><strong>${escapeHtml(c)}</strong></td>
                <td class="mono">${escapeHtml((curTbl.types && curTbl.types[c]) || 'TEXT')}</td>
                <td>${isPk ? '<span class="key-tag">PRIMARY</span>' : fkRef ? `<span class="key-tag fk">FK → ${escapeHtml(fkRef)}</span>` : '—'}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  } else if (tab === 'insert' && curTbl) {
    panel.innerHTML = `
      <div class="row" style="flex-direction:column;align-items:stretch;gap:8px;">
        ${curTbl.cols.map((c) => `
          <label style="display:flex;align-items:center;gap:10px;font-size:.82rem;">
            <span class="mono" style="min-width:120px;">${escapeHtml(c)}</span>
            <input type="text" class="wamp-in pma-ins-val" data-col="${escapeHtml(c)}" placeholder="Valeur pour ${escapeHtml(c)}">
          </label>
        `).join('')}
        <div class="row" style="margin-top:6px;">
          <button type="button" id="pmaInsertSubmit" class="btn btn-ok">Insérer la ligne</button>
        </div>
      </div>
    `;
    $('pmaInsertSubmit')?.addEventListener('click', () => {
      const newRow = {};
      panel.querySelectorAll('.pma-ins-val').forEach((inp) => {
        const val = inp.value.trim();
        newRow[inp.dataset.col] = val === '' ? null : (/^-?\d+(\.\d+)?$/.test(val) ? Number(val) : val);
      });
      curTbl.rows.push(newRow);
      state.wamp.activeTab = 'browse';
      saveState();
      renderWampView();
    });
  } else {
    const defTbl = curTbl ? Object.keys(db.tables).find((k) => db.tables[k] === curTbl) || 'Employer' : 'Employer';
    panel.innerHTML = `
      <textarea id="pmaSqlArea" style="min-height:120px;" placeholder="SELECT * FROM Employer;">SELECT * FROM ${escapeHtml(defTbl)};</textarea>
      <div class="row" style="margin-top:8px;">
        <button type="button" id="pmaRunSqlBtn" class="btn btn-primary">Exécuter</button>
      </div>
      <div id="pmaSqlOut" style="margin-top:10px;"></div>
    `;
    $('pmaRunSqlBtn')?.addEventListener('click', () => {
      const out = $('pmaSqlOut');
      if (!out) return;
      out.innerHTML = `<div class="fb info">Requête exécutée sur la base <span class="mono">${escapeHtml(state.wamp.activeDb)}</span> (${tblNames.length} table(s) disponible(s)).</div>`;
    });
  }
}

function exportSqlDump() {
  const db = getActiveWampDb();
  const lines = [`-- Dump SQL IQ Lab (${state.wamp.activeDb})`, ''];
  Object.entries(db.tables || {}).forEach(([tName, tbl]) => {
    lines.push(`CREATE TABLE ${tName} (`);
    lines.push((tbl.cols || []).map((c) => `  ${c} ${(tbl.types && tbl.types[c]) || 'VARCHAR(100)'}${tbl.pk === c ? ' PRIMARY KEY' : ''}`).join(',\n'));
    lines.push(');\n');
    (tbl.rows || []).forEach((r) => {
      const vals = (tbl.cols || []).map((c) => {
        const v = r[c];
        if (v === null || v === undefined) return 'NULL';
        return typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`;
      }).join(', ');
      lines.push(`INSERT INTO ${tName} (${(tbl.cols || []).join(', ')}) VALUES (${vals});`);
    });
    lines.push('');
  });

  const blob = new Blob([lines.join('\n')], { type: 'application/sql;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${state.wamp.activeDb}.sql`;
  a.click();
  URL.revokeObjectURL(url);
}

async function checkAiConnection() {
  const statusEl = $('apiStatus');
  if (statusEl) statusEl.textContent = 'Vérification du service IA hybride en cours...';
  try {
    const resp = await fetch(`${WORKER_BASE_URL}/api/health`, {
      method: 'GET',
      signal: AbortSignal.timeout(10_000)
    });
    const data = await resp.json().catch(() => ({}));
    aiProviders = data.providers || { gemini: false, cloudflare: false };
    aiAvailable = resp.ok && Boolean(aiProviders.gemini || aiProviders.cloudflare);

    if ($('bEngine') && currentQ) {
      $('bEngine').textContent = aiProviders.gemini ? 'Gemini' : aiProviders.cloudflare ? 'Workers AI' : 'Local';
    }
    if ($('cEnginePill') && currentCodeQ) {
      $('cEnginePill').textContent = aiProviders.gemini ? 'Gemini' : aiProviders.cloudflare ? 'Workers AI' : 'Local';
    }

    if (statusEl) {
      if (aiAvailable) {
        const activeList = [
          aiProviders.gemini ? 'Gemini' : null,
          aiProviders.cloudflare ? 'Cloudflare Workers AI' : null
        ].filter(Boolean).join(' + ');
        statusEl.textContent = `✅ Service IA hybride actif (${activeList}) + repli local.`;
      } else {
        statusEl.textContent = `⚠️ Worker joignable mais aucun fournisseur IA configuré (status=${resp.status}) — mode local actif.`;
      }
    }
  } catch (err) {
    aiAvailable = false;
    if (statusEl) {
      statusEl.textContent = `⚠️ Service distant indisponible (${err?.message || 'erreur réseau / CORS'}) — mode local actif.`;
    }
  }
  if ($('modePill')) {
    $('modePill').textContent = aiAvailable
      ? (aiProviders.gemini ? '✨ Gemini + Local' : '✨ Workers AI + Local')
      : '⚡ Mode Local (35 gabarits)';
  }
}

function bindEvents() {
  $('sbToggleBtn')?.addEventListener('click', () => {
    state.sidebarCollapsed = !state.sidebarCollapsed;
    applySidebarState();
    saveState();
  });

  $('tabSqlBtn')?.addEventListener('click', () => setActiveTab('sql'));
  $('tabDdlBtn')?.addEventListener('click', () => setActiveTab('ddl'));
  $('tabModelBtn')?.addEventListener('click', () => setActiveTab('model'));
  $('tabCourseBtn')?.addEventListener('click', () => setActiveTab('course'));
  $('tabWampBtn')?.addEventListener('click', () => setActiveTab('wamp'));

  $('miniCourseBtn')?.addEventListener('click', () => setActiveTab('course'));
  $('miniSqlBtn')?.addEventListener('click', () => setActiveTab('sql'));
  $('miniCodeBtn')?.addEventListener('click', () => setActiveTab('code'));
  $('miniDdlBtn')?.addEventListener('click', () => setActiveTab('ddl'));
  $('miniModelBtn')?.addEventListener('click', () => setActiveTab('model'));
  $('miniWampBtn')?.addEventListener('click', () => setActiveTab('wamp'));

  document.querySelectorAll('#allDomainsNav .domain-btn[data-cdom]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeCodeDomain = btn.dataset.cdom;
      if ($('codeDomQuickSel')) $('codeDomQuickSel').value = state.activeCodeDomain;
      saveState();
      setActiveTab('code');
      pickCodeQuestion();
    });
  });

  $('regenBtn')?.addEventListener('click', pickSqlQuestion);
  $('hintBtn')?.addEventListener('click', () => $('hintBox')?.classList.toggle('hidden'));
  $('clearBtn')?.addEventListener('click', () => {
    if ($('editor')) $('editor').value = '';
  });
  $('valBtn')?.addEventListener('click', handleValidateSql);
  $('solBtn')?.addEventListener('click', handleShowSqlSolution);

  $('editor')?.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleValidateSql();
    }
  });

  $('schemaBtn')?.addEventListener('click', () => {
    state.schemaCollapsed = !state.schemaCollapsed;
    $('schemaBtn').textContent = state.schemaCollapsed ? 'Déplier' : 'Replier';
    renderSchema();
  });

  $('restoreDbBtn')?.addEventListener('click', () => {
    schema = cloneSchema(SCHEMA_DEFAULT);
    customSchemaActive = false;
    renderSchema();
    hideAlert();
  });

  $('diffSel')?.addEventListener('change', (e) => {
    state.diff = e.target.value;
    saveState();
    pickSqlQuestion();
  });

  $('conceptSel')?.addEventListener('change', (e) => {
    state.concept = e.target.value;
    saveState();
    pickSqlQuestion();
  });

  $('ddlCatSel')?.addEventListener('change', (e) => {
    state.ddlCat = e.target.value;
    saveState();
    pickDdlQuestion();
  });
  $('regenDdlBtn')?.addEventListener('click', pickDdlQuestion);
  $('ddlHintBtn')?.addEventListener('click', () => $('ddlHintBox')?.classList.toggle('hidden'));
  $('clearDdlBtn')?.addEventListener('click', () => {
    if ($('ddlEditor')) $('ddlEditor').value = '';
  });
  $('valDdlBtn')?.addEventListener('click', handleValidateDdl);
  $('solDdlBtn')?.addEventListener('click', () => {
    if (!currentDdl || !$('ddlFbBox')) return;
    $('ddlFbBox').className = 'fb info';
    $('ddlFbBox').classList.remove('hidden');
    $('ddlFbBox').innerHTML = `<strong>💡 Solution</strong><pre class="sol-pre">${highlightSqlTokens(currentDdl.solution || '')}</pre>`;
  });
  $('ddlEditor')?.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleValidateDdl();
    }
  });

  $('scenarioSel')?.addEventListener('change', (e) => {
    state.scenarioId = e.target.value;
    state.modelStep = 1;
    state.mStep1Answers = {};
    saveState();
    renderModelView();
  });
  $('nextScenarioBtn')?.addEventListener('click', () => {
    const idx = MODEL_SCENARIOS.findIndex((s) => s.id === state.scenarioId);
    const next = MODEL_SCENARIOS[(idx + 1) % MODEL_SCENARIOS.length];
    state.scenarioId = next.id;
    state.modelStep = 1;
    state.mStep1Answers = {};
    saveState();
    renderModelView();
  });

  const syncCourseLevel = (lvl) => {
    state.courseLevel = lvl;
    saveState();
    renderCourseView();
  };
  const syncCourseDomain = (dom) => {
    state.courseDomain = dom;
    saveState();
    renderCourseView();
  };
  $('courseLvlSel')?.addEventListener('change', (e) => syncCourseLevel(e.target.value));
  $('courseDomainSel')?.addEventListener('change', (e) => syncCourseDomain(e.target.value));
  $('courseTopDomSel')?.addEventListener('change', (e) => syncCourseDomain(e.target.value));
  document.querySelectorAll('.lvl-btn[data-clvl]').forEach((btn) => {
    btn.addEventListener('click', () => syncCourseLevel(btn.dataset.clvl));
  });

  $('codeDiffSel')?.addEventListener('change', (e) => {
    state.codeDiff = e.target.value;
    saveState();
    pickCodeQuestion();
  });
  $('codeDomQuickSel')?.addEventListener('change', (e) => {
    state.activeCodeDomain = e.target.value;
    saveState();
    pickCodeQuestion();
  });
  $('openDomainCourseBtn')?.addEventListener('click', () => {
    state.courseDomain = state.activeCodeDomain;
    saveState();
    setActiveTab('course');
  });
  $('regenCodeBtn')?.addEventListener('click', pickCodeQuestion);
  $('codeHintBtn')?.addEventListener('click', () => $('codeHintBox')?.classList.toggle('hidden'));
  $('clearCodeBtn')?.addEventListener('click', () => {
    if ($('codeEditor')) $('codeEditor').value = '';
  });
  $('valCodeBtn')?.addEventListener('click', handleValidateCode);
  $('solCodeBtn')?.addEventListener('click', handleShowCodeSolution);
  $('codeEditor')?.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleValidateCode();
    }
  });

  $('wampRestartBtn')?.addEventListener('click', () => {
    state.wamp.running = true;
    saveState();
    renderWampView();
    showAlert('Services Apache 2.4, MariaDB 10.11 et PHP 8.3 redémarrés.');
  });
  $('wampSyncSqlBtn')?.addEventListener('click', () => {
    const db = getActiveWampDb();
    if (db && db.tables) {
      schema = cloneSchema(db);
      customSchemaActive = true;
      setActiveTab('sql');
      renderSchema();
      showAlert(`Base "${state.wamp.activeDb}" chargée dans l'éditeur SQL.`);
    }
  });
  $('wampDumpBtn')?.addEventListener('click', exportSqlDump);
  $('sbExportSqlBtn')?.addEventListener('click', exportSqlDump);

  $('createDbBtn')?.addEventListener('click', () => {
    const raw = ($('newDbInput')?.value || '').trim().replace(/[^a-zA-Z0-9_]/g, '_');
    if (!raw) return;
    if (!state.wamp.databases[raw]) {
      state.wamp.databases[raw] = { tables: {} };
    }
    state.wamp.activeDb = raw;
    state.wamp.activeTable = '';
    $('newDbInput').value = '';
    saveState();
    renderWampView();
  });

  $('dropDbBtn')?.addEventListener('click', () => {
    const names = Object.keys(state.wamp.databases);
    if (names.length <= 1) {
      showAlert('Impossible de supprimer la dernière base de données.');
      return;
    }
    delete state.wamp.databases[state.wamp.activeDb];
    state.wamp.activeDb = Object.keys(state.wamp.databases)[0];
    state.wamp.activeTable = '';
    saveState();
    renderWampView();
  });

  document.querySelectorAll('.pma-tab').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      state.wamp.activeTab = tabBtn.dataset.pmatab;
      saveState();
      renderWampView();
    });
  });

  $('settingsBtn')?.addEventListener('click', () => {
    applyUiSettings();
    $('settingsModal')?.classList.remove('hidden');
  });
  $('closeSettingsBtn')?.addEventListener('click', () => $('settingsModal')?.classList.add('hidden'));
  $('doneSettingsBtn')?.addEventListener('click', () => $('settingsModal')?.classList.add('hidden'));

  $('themeSel')?.addEventListener('change', (e) => {
    state.ui.theme = e.target.value;
    state.ui.fontPattern = 'auto';
    applyUiSettings();
    saveState();
  });

  $('scaleRange')?.addEventListener('input', (e) => {
    state.ui.scale = Number(e.target.value);
    applyUiSettings();
    saveState();
  });

  $('fontRange')?.addEventListener('input', (e) => {
    state.ui.fontSize = Number(e.target.value);
    applyUiSettings();
    saveState();
  });

  $('examChk')?.addEventListener('change', (e) => {
    state.ui.examMode = Boolean(e.target.checked);
    applyUiSettings();
    saveState();
  });

  $('resetUiBtn')?.addEventListener('click', () => {
    state.ui = { ...defaultState().ui };
    applyUiSettings();
    saveState();
  });

  $('apiBtn')?.addEventListener('click', () => {
    $('apiModal')?.classList.remove('hidden');
    checkAiConnection();
  });
  $('closeModalBtn')?.addEventListener('click', () => $('apiModal')?.classList.add('hidden'));
  $('cancelKeyBtn')?.addEventListener('click', () => $('apiModal')?.classList.add('hidden'));
  $('checkAIButton')?.addEventListener('click', checkAiConnection);

  $('resetBtn')?.addEventListener('click', () => {
    state = defaultState();
    schema = cloneSchema(SCHEMA_DEFAULT);
    customSchemaActive = false;
    saveState();
    applyUiSettings();
    applySidebarState();
    updateHeaderStats();
    populateScenarioSelect();
    pickSqlQuestion();
    renderSchema();
    setActiveTab('sql');
    showAlert('Progression réinitialisée.');
  });

  $('closeAlertBtn')?.addEventListener('click', hideAlert);
}

function init() {
  loadAuthSession();
  ensureAuthUi();
  bindEvents();
  applyUiSettings();
  applySidebarState();
  updateHeaderStats();
  populateScenarioSelect();

  if ($('diffSel')) $('diffSel').value = state.diff;
  if ($('conceptSel')) $('conceptSel').value = state.concept;
  if ($('ddlCatSel')) $('ddlCatSel').value = state.ddlCat;
  if ($('codeDiffSel')) $('codeDiffSel').value = state.codeDiff;
  if ($('codeDomQuickSel')) $('codeDomQuickSel').value = state.activeCodeDomain;

  renderKeywordBar('kwBar', SQL_KEYWORDS, 'editor');
  renderKeywordBar('ddlKwBar', DDL_KEYWORDS, 'ddlEditor');

  renderSchema();
  setActiveTab(state.activeTab || 'sql');
  pickSqlQuestion();
  checkAiConnection();
  fetchCloudProgressOnBoot();
}

init();
