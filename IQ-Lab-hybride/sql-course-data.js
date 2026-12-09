// js/sql-course-data.js
export const SQL_COURSE_MODULES = [
  {
    id: "ldd",
    title: "LDD — Définition de données",
    summary:
      "Créer, modifier ou supprimer des bases et des tables (CREATE, ALTER, DROP, RENAME) ainsi que les types et contraintes (NOT NULL, DEFAULT).",
    examples: [
      {
        label: "Création de table (Utilisateur)",
        sql: `CREATE TABLE Utilisateur (
  Id INTEGER(10) NOT NULL,
  Nom VARCHAR(100) NOT NULL,
  Prenom VARCHAR(100) NOT NULL,
  Email VARCHAR(255) NOT NULL,
  Date_naissance DATE,
  Pays VARCHAR(255) DEFAULT 'France',
  Ville VARCHAR(255),
  Code_postal INTEGER(5),
  Nbr_achat INTEGER(2)
);`
      },
      {
        label: "Modification de colonne (ALTER TABLE)",
        sql: `ALTER TABLE Utilisateur ADD Adresse_rue VARCHAR(255);
ALTER TABLE Utilisateur MODIFY Pays CHAR(2);`
      }
    ]
  },
  {
    id: "lmd-select",
    title: "LMD — Interrogation et filtrage (SELECT / WHERE)",
    summary:
      "Projeter des colonnes, éliminer les doublons avec DISTINCT, filtrer avec WHERE (AND, OR, IN, BETWEEN, LIKE, IS NOT NULL) et trier avec ORDER BY.",
    examples: [
      {
        label: "Filtre sur plage et tri multi-colonnes",
        sql: `SELECT Nom, Prenom, Salaire
FROM Employer
WHERE Salaire BETWEEN 1200 AND 1800
ORDER BY Nom ASC, Prenom DESC;`
      },
      {
        label: "Recherche sur motif et valeur non nulle",
        sql: `SELECT Nom, Prenom, Ville
FROM Employer
WHERE Ville IN ('Lille', 'Nice', 'Marseille')
  AND Code_postal IS NOT NULL;`
      }
    ]
  },
  {
    id: "lmd-agreg",
    title: "LMD — Agrégats, jointures et écriture",
    summary:
      "Utiliser GROUP BY et HAVING avec SUM/COUNT/AVG, relier plusieurs tables sur une clé commune, et mettre à jour/supprimer avec UPDATE et DELETE.",
    examples: [
      {
        label: "Regroupement et filtre d'agrégat (Achat)",
        sql: `SELECT client, SUM(tarif) AS total_achats
FROM Achat
GROUP BY client
HAVING SUM(tarif) > 40;`
      },
      {
        label: "Jointure Employer / Agence",
        sql: `SELECT Agence.Region, Employer.Nom, Employer.Prenom
FROM Employer
JOIN Agence ON Employer.Ref = Agence.Ref
WHERE Agence.Localite = 'Lille';`
      }
    ]
  },
  {
    id: "lcd",
    title: "LCD — Contrôle des droits (GRANT / REVOKE)",
    summary:
      "Attribuer ou retirer des privilèges (SELECT, INSERT, UPDATE, DELETE) sur une table à un utilisateur ou un rôle.",
    examples: [
      {
        label: "Attribution puis retrait de droits",
        sql: `GRANT SELECT, INSERT ON Employer TO Scott;
REVOKE INSERT, UPDATE, DELETE ON Employer FROM Public;`
      }
    ]
  }
];

export const SQL_SAMPLE_TABLES = {
  Employer: [
    { Id: 1, Nom: "Gauthier", Prenom: "Nelly", Age: 41, Salaire: 1650.99, Ville: "Cergy", Code_postal: "95200", Ref: "LIL01" },
    { Id: 2, Nom: "Dupont", Prenom: "Eric", Age: 52, Salaire: 1875.78, Ville: "Nice", Code_postal: "06120", Ref: "HAV01" },
    { Id: 3, Nom: "Perez", Prenom: "Frederic", Age: 27, Salaire: 1200.89, Ville: "Nice", Code_postal: "06120", Ref: "LIL02" },
    { Id: 4, Nom: "Coquet", Prenom: "Alex", Age: 41, Salaire: 1700.92, Ville: "Lille", Code_postal: "59000", Ref: "LIL01" }
  ],
  Achat: [
    { id: 1, client: "Pierre", tarif: 102, date: "2012-10-23" },
    { id: 2, client: "Simon", tarif: 47, date: "2012-10-27" },
    { id: 3, client: "Marie", tarif: 18, date: "2012-11-05" },
    { id: 4, client: "Marie", tarif: 20, date: "2012-11-14" },
    { id: 5, client: "Pierre", tarif: 160, date: "2012-12-03" }
  ],
  Agence: [
    { Ref: "LIL01", Localite: "Lille", Region: "Nord-Pas-de-Calais" },
    { Ref: "LIL02", Localite: "Lille", Region: "Nord-Pas-de-Calais" },
    { Ref: "HAV01", Localite: "Le Havre", Region: "Normandie" }
  ]
};

export const SQL_EXERCISES = [
  {
    id: "sql-where-in",
    diff: "Débutant",
    concept: "WHERE",
    title: "Employés par villes (IN)",
    prompt:
      "Sélectionne toutes les colonnes de la table Employer pour les employés travaillant à 'Lille', 'Nice' ou 'Marseille'.",
    hints: [
      "Utilise la clause WHERE avec l'opérateur IN (...) pour tester une liste de villes.",
      "Pense à terminer l'instruction par un point-virgule ';'."
    ],
    solution: "SELECT * FROM Employer WHERE Ville IN ('Lille', 'Nice', 'Marseille');",
    expectedTable: "Employer",
    predicate: (row) => ["Lille", "Nice", "Marseille"].includes(row.Ville)
  },
  {
    id: "sql-where-notnull",
    diff: "Débutant",
    concept: "WHERE",
    title: "Code postal renseigné (IS NOT NULL)",
    prompt:
      "Affiche uniquement les colonnes Nom et Prenom des employés dont Code_postal n'est pas NULL.",
    hints: [
      "En SQL, on vérifie l'absence de valeur nulle avec IS NOT NULL (et non = NULL).",
      "Projette uniquement Nom et Prenom dans le SELECT."
    ],
    solution: "SELECT Nom, Prenom FROM Employer WHERE Code_postal IS NOT NULL;",
    expectedTable: "Employer",
    columns: ["Nom", "Prenom"],
    predicate: (row) => row.Code_postal !== null && row.Code_postal !== undefined && String(row.Code_postal).trim() !== ""
  },
  {
    id: "sql-orderby-multi",
    diff: "Intermédiaire",
    concept: "ORDER BY",
    title: "Salaire > 1500 et tri composé",
    prompt:
      "Sélectionne toutes les colonnes de Employer pour les salaires strictement supérieurs à 1500, triés par Nom croissant (ASC) puis par Prenom décroissant (DESC).",
    hints: [
      "Filtre d'abord les lignes avec WHERE Salaire > 1500.",
      "Ajoute ORDER BY Nom ASC, Prenom DESC à la fin de la requête."
    ],
    solution: "SELECT * FROM Employer WHERE Salaire > 1500 ORDER BY Nom ASC, Prenom DESC;",
    expectedTable: "Employer",
    predicate: (row) => Number(row.Salaire) > 1500,
    orderBy: [
      { col: "Nom", dir: "ASC" },
      { col: "Prenom", dir: "DESC" }
    ]
  },
  {
    id: "sql-groupby-having",
    diff: "Intermédiaire",
    concept: "GROUP BY / HAVING",
    title: "Clients ayant commandé plus de 40",
    prompt:
      "Depuis la table Achat, affiche chaque client et la somme de ses achats (SUM(tarif)), uniquement pour les clients dont le total est strictement supérieur à 40.",
    hints: [
      "Regroupe les lignes par client avec GROUP BY client.",
      "Comme le filtre porte sur SUM(tarif), utilise HAVING SUM(tarif) > 40 et non WHERE."
    ],
    solution: "SELECT client, SUM(tarif) FROM Achat GROUP BY client HAVING SUM(tarif) > 40;",
    expectedGroup: {
      table: "Achat",
      groupCol: "client",
      aggCol: "tarif",
      minSumExclusive: 40
    }
  },
  {
    id: "sql-join-agence",
    diff: "Avancé",
    concept: "JOIN",
    title: "Employés de l'agence de Lille",
    prompt:
      "Affiche Region, Nom et Prenom des employés rattachés à une agence située à 'Lille' (Localite = 'Lille') en reliant Employer et Agence sur Ref.",
    hints: [
      "Associe les deux tables via l'égalité des clés Employer.Ref = Agence.Ref.",
      "Filtre ensuite sur Localite = 'Lille'."
    ],
    solution:
      "SELECT Region, Nom, Prenom FROM Employer, Agence WHERE Employer.Ref = Agence.Ref AND Localite = 'Lille';",
    expectedJoin: {
      filterLocalite: "Lille",
      columns: ["Region", "Nom", "Prenom"]
    }
  }
];
