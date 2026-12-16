// js/local-templates.js — Gabarits locaux et helpers purs de filtrage (sans UI ni réseau)
import { SCHEMA_KITS, EXTENDED_BASE_TABLES } from './schema-kits.js';
import { cloneDefaultDbRows } from './sql-engine.js';

export const SQL_KEYWORDS = [
  'SELECT', 'DISTINCT', '*', 'FROM', 'WHERE', 'AND', 'OR', 'BETWEEN',
  'IN', 'LIKE', 'IS NOT NULL', 'IS NULL', 'ORDER BY', 'ASC', 'DESC', 'LIMIT',
  'COUNT', 'AVG', 'SUM', 'MIN', 'MAX', 'GROUP BY', 'HAVING', 'JOIN', 'ON',
  'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM'
];

export const DDL_KEYWORDS = [
  'CREATE TABLE', 'INT', 'VARCHAR(100)', 'DECIMAL(10,2)', 'DATE',
  'PRIMARY KEY', 'FOREIGN KEY', 'REFERENCES', 'NOT NULL', 'UNIQUE',
  'ALTER TABLE', 'ADD COLUMN', 'MODIFY COLUMN', 'DROP COLUMN', 'DROP TABLE',
  'INSERT INTO', 'UPDATE', 'SET', 'DELETE FROM', 'WHERE'
];

export const DDL_DIFFICULTIES = ['Toutes', 'Débutant', 'Intermédiaire', 'Avancé', 'Expert'];

export const DDL_CATEGORIES = [
  'Toutes',
  'CREATE TABLE',
  'ALTER TABLE',
  'DROP TABLE',
  'INSERT',
  'UPDATE',
  'DELETE'
];

export const CODE_KEYWORDS_BY_DOMAIN = {
  CPP: ['class', 'public:', 'private:', 'protected:', 'virtual', 'override', 'const', 'std::cout', 'std::vector', 'return 0;'],
  MICROPYTHON: ['from machine import Pin, PWM, ADC', 'import time', 'Pin(2, Pin.OUT)', '.value(1)', '.duty_u16()', 'while True:', 'time.sleep_ms(200)'],
  PYTHON: ['def ', 'return ', 'for ', 'in ', 'if ', 'elif ', 'else:', 'len(', 'sum(', '[x for x in '],
  WEB: ['document.querySelector(', 'addEventListener(', 'classList.toggle(', 'fetch(', 'async ', 'await ', 'display: flex;', 'grid-template-columns:'],
  PHPAJAX: ['<?php', 'header("Content-Type: application/json");', 'json_encode(', '$_GET', '$_POST', 'fetch("api.php")', 'PDO', 'prepare('],
  FLASK: ['@app.route("/api/', 'methods=["GET", "POST"]', 'request.get_json()', 'jsonify(', 'render_template(', '{{ item }}', '{% for x in items %}']
};

export const TABLE_META = {
  employer: { pk: 'Id', fk: { Ref: 'agence.Ref' } },
  achat: { pk: 'id', fk: {} },
  agence: { pk: 'Ref', fk: {} },
  utilisateur: { pk: 'Id', fk: {} },
  departement: { pk: 'id_dept', fk: {} },
  projet: { pk: 'id_projet', fk: { id_dept: 'departement.id_dept' } },
  affectation: { pk: 'id_aff', fk: { Id_employe: 'employer.Id', id_projet: 'projet.id_projet' } },
  produit: { pk: 'id_prod', fk: {} },
  commande: { pk: 'id_cmd', fk: {} },
  ligne_commande: { pk: 'id_ligne', fk: { id_cmd: 'commande.id_cmd', id_prod: 'produit.id_prod' } },
  auteur: { pk: 'id_auteur', fk: {} },
  livre: { pk: 'id_livre', fk: { id_auteur: 'auteur.id_auteur' } },
  emprunt: { pk: 'id_emp', fk: { id_livre: 'livre.id_livre' } },
  etudiant: { pk: 'id_etud', fk: {} },
  cours: { pk: 'id_cours', fk: {} },
  inscription: { pk: 'id_insc', fk: { id_etud: 'etudiant.id_etud', id_cours: 'cours.id_cours' } }
};

export const SQL_TEMPLATES = [
  {
    id: 'sql-1',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Extrayez le nom, le prénom et la ville de chaque membre du personnel.',
    hint: 'Projetez Nom, Prenom et Ville depuis la table employer.',
    solution: 'SELECT Nom, Prenom, Ville FROM employer;',
    explanation: 'La projection sélectionne uniquement les colonnes demandées sur la table employer.',
    xp: 20
  },
  {
    id: 'sql-2',
    concept: 'WHERE',
    diff: 'Débutant',
    prompt: 'Récupérez l’ensemble des colonnes pour les employés résidant à Nice.',
    hint: "Appliquez un filtre d'égalité sur Ville avec la valeur 'Nice'.",
    solution: "SELECT * FROM employer WHERE Ville = 'Nice';",
    explanation: 'Le filtrage retient uniquement les lignes correspondant à la ville indiquée.',
    xp: 20
  },
  {
    id: 'sql-3',
    concept: 'WHERE',
    diff: 'Débutant',
    prompt: 'Affichez le nom et le prénom des employés dont le code postal est renseigné.',
    hint: 'Vérifiez qu’une colonne n’est pas vide à l’aide de IS NOT NULL.',
    solution: 'SELECT Nom, Prenom FROM employer WHERE Code_postal IS NOT NULL;',
    explanation: 'Une valeur absente se teste avec IS NOT NULL plutôt qu’avec une égalité classique.',
    xp: 25
  },
  {
    id: 'sql-4',
    concept: 'ORDER BY',
    diff: 'Intermédiaire',
    prompt: 'Présentez le nom et le salaire de chaque employé, du salaire le plus élevé au plus faible.',
    hint: 'Ordonnez sur Salaire en sens décroissant (DESC).',
    solution: 'SELECT Nom, Salaire FROM employer ORDER BY Salaire DESC;',
    explanation: 'Le tri décroissant place d’abord les rémunérations les plus élevées.',
    xp: 25
  },
  {
    id: 'sql-5',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Obtenez pour chaque client la somme de ses achats enregistrés dans achat.',
    hint: 'Regroupez par client et cumulez tarif.',
    solution: 'SELECT client, SUM(tarif) FROM achat GROUP BY client;',
    explanation: 'Le regroupement par client permet de cumuler les montants d’achat de chacun.',
    xp: 30
  },
  {
    id: 'sql-6',
    concept: 'JOIN',
    diff: 'Avancé',
    prompt: 'Associez chaque employé à la localité de son agence en affichant son nom et cette localité.',
    hint: 'Rapprochez employer et agence à partir de leur clé de rattachement Ref.',
    solution: 'SELECT employer.Nom, agence.Localite FROM employer JOIN agence ON employer.Ref = agence.Ref;',
    explanation: 'La jointure croise les employés et les agences grâce à la correspondance sur Ref.',
    xp: 35
  },
  {
    id: 'sql-7',
    concept: 'JOIN',
    diff: 'Expert',
    prompt: 'Donnez le nom et le salaire des employés rattachés à une agence de Lille, classés par salaire décroissant.',
    hint: 'Croisez les deux tables sur Ref, restreignez la localité à Lille, puis triez par Salaire DESC.',
    solution: "SELECT employer.Nom, employer.Salaire FROM employer JOIN agence ON employer.Ref = agence.Ref WHERE agence.Localite = 'Lille' ORDER BY employer.Salaire DESC;",
    explanation: 'Combine jointure sur Ref, critère sur la localité et tri décroissant du salaire.',
    xp: 45
  },
  {
    id: 'sql-8',
    concept: 'GROUP BY',
    diff: 'Expert',
    prompt: 'Calculez le cumul des achats d’au moins 20 par client, classé du cumul le plus grand au plus petit.',
    hint: 'Filtrez d’abord les lignes à partir de 20, regroupez par client, puis triez sur le total décroissant.',
    solution: 'SELECT client, SUM(tarif) FROM achat WHERE tarif >= 20 GROUP BY client ORDER BY SUM(tarif) DESC;',
    explanation: 'Filtre les transactions éligibles, agrège par client et trie les totaux.',
    xp: 45
  },
  {
    id: 'sql-9',
    concept: 'WHERE',
    diff: 'Débutant',
    prompt: 'Affichez le nom et le prix des articles appartenant à la catégorie Hardware.',
    hint: "Filtrez la table produit sur la catégorie 'Hardware'.",
    solution: "SELECT nom_prod, prix FROM produit WHERE categorie = 'Hardware';",
    explanation: 'Sélectionne nom_prod et prix pour les produits de la catégorie Hardware.',
    xp: 20
  },
  {
    id: 'sql-10',
    concept: 'WHERE',
    diff: 'Débutant',
    prompt: 'Repérez tous les produits actuellement épuisés en stock.',
    hint: 'Filtrez les lignes de produit dont le stock vaut 0.',
    solution: 'SELECT * FROM produit WHERE stock = 0;',
    explanation: 'Permet d’identifier les références dont la quantité en stock est nulle.',
    xp: 20
  },
  {
    id: 'sql-11',
    concept: 'ORDER BY',
    diff: 'Intermédiaire',
    prompt: 'Affichez le nom et le prix de chaque produit du moins cher au plus cher.',
    hint: 'Triez la table produit sur prix en ordre croissant.',
    solution: 'SELECT nom_prod, prix FROM produit ORDER BY prix ASC;',
    explanation: 'Le tri croissant présente les articles du tarif le plus bas au plus élevé.',
    xp: 25
  },
  {
    id: 'sql-12',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Calculez le montant total commandé par chaque client à partir des commandes.',
    hint: 'Regroupez par client et faites la somme de total_cmd.',
    solution: 'SELECT client, SUM(total_cmd) FROM commande GROUP BY client;',
    explanation: 'Cumule le montant total des commandes pour chaque client.',
    xp: 30
  },
  {
    id: 'sql-13',
    concept: 'JOIN',
    diff: 'Avancé',
    prompt: 'Affichez le titre de chaque ouvrage accompagné du nom de son auteur.',
    hint: 'Reliez livre et auteur via id_auteur.',
    solution: 'SELECT livre.titre, auteur.nom_auteur FROM livre JOIN auteur ON livre.id_auteur = auteur.id_auteur;',
    explanation: 'Rapproche chaque livre de son auteur grâce à la clé id_auteur.',
    xp: 35
  },
  {
    id: 'sql-14',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Retrouvez le titre et l’année des livres de science-fiction parus strictement après 1950.',
    hint: 'Combinez deux critères sur genre et annee.',
    solution: "SELECT titre, annee FROM livre WHERE genre = 'Science-Fiction' AND annee > 1950;",
    explanation: 'Les deux conditions doivent être satisfaites simultanément pour retenir l’ouvrage.',
    xp: 30
  },
  {
    id: 'sql-15',
    concept: 'JOIN',
    diff: 'Avancé',
    prompt: 'Listez pour chaque emprunt le lecteur, la date d’emprunt et le titre du livre concerné.',
    hint: 'Joignez emprunt et livre sur id_livre.',
    solution: 'SELECT emprunt.lecteur, emprunt.date_emprunt, livre.titre FROM emprunt JOIN livre ON emprunt.id_livre = livre.id_livre;',
    explanation: 'Associe chaque mouvement d’emprunt au titre du livre correspondant.',
    xp: 35
  },
  {
    id: 'sql-16',
    concept: 'ORDER BY',
    diff: 'Intermédiaire',
    prompt: 'Affichez le nom, le prénom et la moyenne des étudiants classés de la meilleure moyenne à la moins élevée.',
    hint: 'Triez etudiant sur moyenne de façon décroissante.',
    solution: 'SELECT nom_etud, prenom_etud, moyenne FROM etudiant ORDER BY moyenne DESC;',
    explanation: 'Ordonne les étudiants par moyenne décroissante.',
    xp: 25
  },
  {
    id: 'sql-17',
    concept: 'JOIN',
    diff: 'Avancé',
    prompt: 'Affichez pour chaque inscription le nom de l’étudiant, l’intitulé du cours et la note obtenue.',
    hint: 'Reliez inscription à etudiant sur id_etud et à cours sur id_cours.',
    solution: 'SELECT etudiant.nom_etud, cours.intitule, inscription.note FROM inscription JOIN etudiant ON inscription.id_etud = etudiant.id_etud JOIN cours ON inscription.id_cours = cours.id_cours;',
    explanation: 'Croise trois tables pour afficher l’étudiant, la matière et la note.',
    xp: 40
  },
  {
    id: 'sql-18',
    concept: 'GROUP BY',
    diff: 'Avancé',
    prompt: 'Calculez le volume horaire total attribué à chaque projet dans affectation.',
    hint: 'Regroupez par id_projet et cumulez heures.',
    solution: 'SELECT id_projet, SUM(heures) FROM affectation GROUP BY id_projet;',
    explanation: 'Additionne les heures affectées pour chaque identifiant de projet.',
    xp: 35
  },
  {
    id: 'sql-19',
    concept: 'JOIN',
    diff: 'Expert',
    prompt: 'Affichez le titre de chaque projet et le nom du département auquel il est rattaché.',
    hint: 'Reliez projet et departement sur id_dept.',
    solution: 'SELECT projet.titre, departement.nom_dept FROM projet JOIN departement ON projet.id_dept = departement.id_dept;',
    explanation: 'Associe chaque projet à son département d’appartenance.',
    xp: 35
  },
  {
    id: 'sql-20',
    concept: 'JOIN',
    diff: 'Expert',
    prompt: 'Présentez pour chaque ligne de commande le client, la date de commande, le nom du produit et la quantité.',
    hint: 'Reliez ligne_commande à commande (id_cmd) et à produit (id_prod).',
    solution: 'SELECT commande.client, commande.date_cmd, produit.nom_prod, ligne_commande.quantite FROM ligne_commande JOIN commande ON ligne_commande.id_cmd = commande.id_cmd JOIN produit ON ligne_commande.id_prod = produit.id_prod;',
    explanation: 'Reconstitue le détail de chaque commande avec l’identité du client et le produit.',
    xp: 45
  }
];

export const EXTRA_KIT_SQL_TEMPLATES = [
  {
    id: 'sql-21',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez le nom, le prénom et la ville de chaque utilisateur inscrit.',
    hint: 'Projetez Nom, Prenom et Ville depuis utilisateur.',
    solution: 'SELECT Nom, Prenom, Ville FROM utilisateur;',
    explanation: 'Sélectionne les colonnes d’identité et de localisation sur utilisateur.',
    xp: 20
  },
  {
    id: 'sql-22',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Récupérez toutes les informations des utilisateurs âgés d’au moins 30 ans.',
    hint: 'Filtrez utilisateur sur Age supérieur ou égal à 30.',
    solution: 'SELECT * FROM utilisateur WHERE Age >= 30;',
    explanation: 'Retient les utilisateurs dont l’âge est égal ou supérieur à 30.',
    xp: 25
  },
  {
    id: 'sql-23',
    concept: 'ORDER BY',
    diff: 'Intermédiaire',
    prompt: 'Affichez le nom et la ville des utilisateurs par ordre alphabétique de nom.',
    hint: 'Triez utilisateur sur Nom en ordre croissant.',
    solution: 'SELECT Nom, Ville FROM utilisateur ORDER BY Nom ASC;',
    explanation: 'Classe les utilisateurs de A à Z selon leur nom.',
    xp: 25
  },
  {
    id: 'sql-24',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Listez le nom et le budget de chaque département.',
    hint: 'Projetez nom_dept et budget depuis departement.',
    solution: 'SELECT nom_dept, budget FROM departement;',
    explanation: 'Affiche l’intitulé et le budget de chaque département.',
    xp: 20
  },
  {
    id: 'sql-25',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez le nom et le pays d’origine de chaque auteur.',
    hint: 'Projetez nom_auteur et pays_auteur depuis auteur.',
    solution: 'SELECT nom_auteur, pays_auteur FROM auteur;',
    explanation: 'Sélectionne les informations essentielles de la table auteur.',
    xp: 20
  },
  {
    id: 'sql-26',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Calculez la note moyenne obtenue pour chaque identifiant de cours dans inscription.',
    hint: 'Regroupez par id_cours et calculez la moyenne de note.',
    solution: 'SELECT id_cours, AVG(note) FROM inscription GROUP BY id_cours;',
    explanation: 'Agrège les notes par cours pour obtenir la moyenne de chacun.',
    xp: 30
  }
];

export const MASSIVE_SQL_TEMPLATES = [
  {
    id: 'sql-27',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez le nom, le prénom et le salaire de chaque employé.',
    hint: 'Projetez Nom, Prenom et Salaire depuis employer.',
    solution: 'SELECT Nom, Prenom, Salaire FROM employer;',
    explanation: 'Affiche les informations principales de rémunération des employés.',
    xp: 20
  },
  {
    id: 'sql-28',
    concept: 'WHERE',
    diff: 'Débutant',
    prompt: 'Récupérez les employés dont le salaire dépasse strictement 3000.',
    hint: 'Filtrez employer sur Salaire > 3000.',
    solution: 'SELECT * FROM employer WHERE Salaire > 3000;',
    explanation: 'Filtre les employés selon un seuil salarial strict.',
    xp: 20
  },
  {
    id: 'sql-29',
    concept: 'WHERE',
    diff: 'Débutant',
    prompt: 'Affichez le nom et la ville des employés âgés d’au plus 35 ans.',
    hint: 'Filtrez sur Age <= 35.',
    solution: 'SELECT Nom, Ville FROM employer WHERE Age <= 35;',
    explanation: 'Sélectionne les employés dont l’âge est inférieur ou égal à 35.',
    xp: 20
  },
  {
    id: 'sql-30',
    concept: 'WHERE',
    diff: 'Débutant',
    prompt: 'Repérez les employés pour lesquels aucun code postal n’est renseigné.',
    hint: 'Testez l’absence de valeur avec IS NULL sur Code_postal.',
    solution: 'SELECT * FROM employer WHERE Code_postal IS NULL;',
    explanation: 'Filtre les lignes où Code_postal vaut NULL.',
    xp: 20
  },
  {
    id: 'sql-31',
    concept: 'ORDER BY',
    diff: 'Débutant',
    prompt: 'Affichez le nom et l’âge des employés du plus jeune au plus âgé.',
    hint: 'Triez sur Age en ordre croissant.',
    solution: 'SELECT Nom, Age FROM employer ORDER BY Age ASC;',
    explanation: 'Classe les employés par âge croissant.',
    xp: 20
  },
  {
    id: 'sql-32',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez la localité et le chiffre d’affaires de chaque agence.',
    hint: 'Projetez Localite et Chiffre_affaires depuis agence.',
    solution: 'SELECT Localite, Chiffre_affaires FROM agence;',
    explanation: 'Sélectionne la ville et le chiffre d’affaires des agences.',
    xp: 20
  },
  {
    id: 'sql-33',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Récupérez les agences dont le chiffre d’affaires est d’au moins 500000.',
    hint: 'Filtrez agence sur Chiffre_affaires >= 500000.',
    solution: 'SELECT * FROM agence WHERE Chiffre_affaires >= 500000;',
    explanation: 'Retient les agences atteignant ou dépassant 500000 de chiffre d’affaires.',
    xp: 25
  },
  {
    id: 'sql-34',
    concept: 'ORDER BY',
    diff: 'Intermédiaire',
    prompt: 'Listez la localité et le chiffre d’affaires des agences du plus élevé au plus faible.',
    hint: 'Triez sur Chiffre_affaires en ordre décroissant.',
    solution: 'SELECT Localite, Chiffre_affaires FROM agence ORDER BY Chiffre_affaires DESC;',
    explanation: 'Classe les agences par chiffre d’affaires décroissant.',
    xp: 25
  },
  {
    id: 'sql-35',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Affichez le nom, le prénom et la ville des employés situés à Paris ou à Lyon.',
    hint: 'Filtrez Ville sur l’ensemble composé de Paris et Lyon.',
    solution: "SELECT Nom, Prenom, Ville FROM employer WHERE Ville IN ('Paris', 'Lyon');",
    explanation: 'L’opérateur IN vérifie si la valeur appartient à la liste proposée.',
    xp: 25
  },
  {
    id: 'sql-36',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Affichez le nom et le salaire des employés rémunérés entre 2500 et 4000 inclus.',
    hint: 'Utilisez un intervalle borné par 2500 et 4000 sur Salaire.',
    solution: 'SELECT Nom, Salaire FROM employer WHERE Salaire BETWEEN 2500 AND 4000;',
    explanation: 'BETWEEN encadre la valeur entre deux bornes incluses.',
    xp: 25
  },
  {
    id: 'sql-37',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Calculez le salaire moyen constaté dans chaque ville.',
    hint: 'Regroupez par Ville et appliquez la moyenne sur Salaire.',
    solution: 'SELECT Ville, AVG(Salaire) FROM employer GROUP BY Ville;',
    explanation: 'Calcule la moyenne des salaires pour chaque ville.',
    xp: 30
  },
  {
    id: 'sql-38',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Déterminez l’effectif d’employés présent dans chaque ville.',
    hint: 'Regroupez par Ville et comptez les lignes.',
    solution: 'SELECT Ville, COUNT(*) FROM employer GROUP BY Ville;',
    explanation: 'Compte le nombre d’enregistrements par ville.',
    xp: 30
  },
  {
    id: 'sql-39',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Calculez la masse salariale cumulée par référence d’agence.',
    hint: 'Regroupez par Ref et additionnez Salaire.',
    solution: 'SELECT Ref, SUM(Salaire) FROM employer GROUP BY Ref;',
    explanation: 'Additionne les salaires regroupés par référence d’agence.',
    xp: 30
  },
  {
    id: 'sql-40',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez le titre et le statut de chaque projet.',
    hint: 'Projetez titre et statut depuis projet.',
    solution: 'SELECT titre, statut FROM projet;',
    explanation: 'Sélectionne le titre et l’état d’avancement de chaque projet.',
    xp: 20
  },
  {
    id: 'sql-41',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Récupérez tous les projets dont le statut indique qu’ils sont en cours.',
    hint: "Filtrez projet sur statut = 'En cours'.",
    solution: "SELECT * FROM projet WHERE statut = 'En cours';",
    explanation: 'Ne conserve que les projets actuellement en cours.',
    xp: 25
  },
  {
    id: 'sql-42',
    concept: 'ORDER BY',
    diff: 'Intermédiaire',
    prompt: 'Affichez le titre et le budget de chaque projet du budget le plus élevé au plus bas.',
    hint: 'Triez projet sur budget_proj décroissant.',
    solution: 'SELECT titre, budget_proj FROM projet ORDER BY budget_proj DESC;',
    explanation: 'Ordonne les projets par budget décroissant.',
    xp: 25
  },
  {
    id: 'sql-43',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Calculez le budget total des projets regroupés par statut.',
    hint: 'Regroupez par statut et faites la somme de budget_proj.',
    solution: 'SELECT statut, SUM(budget_proj) FROM projet GROUP BY statut;',
    explanation: 'Cumule les budgets de projets par statut.',
    xp: 30
  },
  {
    id: 'sql-44',
    concept: 'JOIN',
    diff: 'Avancé',
    prompt: 'Affichez le nom, le prénom et la localité de l’agence associée à chaque employé.',
    hint: 'Joignez employer et agence sur Ref.',
    solution: 'SELECT employer.Nom, employer.Prenom, agence.Localite FROM employer JOIN agence ON employer.Ref = agence.Ref;',
    explanation: 'Relie chaque employé à la localité de son agence.',
    xp: 35
  },
  {
    id: 'sql-45',
    concept: 'JOIN',
    diff: 'Avancé',
    prompt: 'Affichez le titre de chaque projet ainsi que le responsable de son département.',
    hint: 'Joignez projet et departement sur id_dept.',
    solution: 'SELECT projet.titre, departement.responsable FROM projet JOIN departement ON projet.id_dept = departement.id_dept;',
    explanation: 'Croise les projets avec le responsable du département correspondant.',
    xp: 35
  },
  {
    id: 'sql-46',
    concept: 'JOIN',
    diff: 'Avancé',
    prompt: 'Affichez le nom de l’employé, le titre du projet et le volume d’heures affecté.',
    hint: 'Reliez affectation à employer et à projet.',
    solution: 'SELECT employer.Nom, projet.titre, affectation.heures FROM affectation JOIN employer ON affectation.Id_employe = employer.Id JOIN projet ON affectation.id_projet = projet.id_projet;',
    explanation: 'Rassemble l’employé, le projet et les heures affectées.',
    xp: 40
  },
  {
    id: 'sql-47',
    concept: 'GROUP BY',
    diff: 'Avancé',
    prompt: 'Calculez le total d’heures affectées pour chaque identifiant d’employé.',
    hint: 'Regroupez par Id_employe et cumulez heures.',
    solution: 'SELECT Id_employe, SUM(heures) FROM affectation GROUP BY Id_employe;',
    explanation: 'Additionne les heures d’affectation par employé.',
    xp: 35
  },
  {
    id: 'sql-48',
    concept: 'GROUP BY',
    diff: 'Expert',
    prompt: 'Calculez le total d’heures par projet en ne tenant compte que des affectations d’au moins 90 heures.',
    hint: 'Filtrez les lignes où heures >= 90 avant de regrouper par id_projet.',
    solution: 'SELECT id_projet, SUM(heures) FROM affectation WHERE heures >= 90 GROUP BY id_projet;',
    explanation: 'Applique un filtre sur les affectations puis cumule les heures par projet.',
    xp: 45
  },
  {
    id: 'sql-49',
    concept: 'ORDER BY',
    diff: 'Expert',
    prompt: 'Listez le nom et le budget des départements du plus gros budget au plus petit.',
    hint: 'Triez departement sur budget en ordre décroissant.',
    solution: 'SELECT nom_dept, budget FROM departement ORDER BY budget DESC;',
    explanation: 'Classe les départements selon leur budget décroissant.',
    xp: 25
  },
  {
    id: 'sql-50',
    concept: 'WHERE',
    diff: 'Expert',
    prompt: 'Retrouvez les projets en cours dont le budget dépasse strictement 20000.',
    hint: 'Combinez une condition sur budget_proj et une condition sur statut.',
    solution: "SELECT * FROM projet WHERE budget_proj > 20000 AND statut = 'En cours';",
    explanation: 'Filtre les projets actifs au budget supérieur à 20000.',
    xp: 35
  },
  {
    id: 'sql-51',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Récupérez l’intégralité des colonnes et lignes de la table achat.',
    hint: 'Sélectionnez toutes les colonnes de achat.',
    solution: 'SELECT * FROM achat;',
    explanation: 'Retourne toutes les lignes et colonnes de achat.',
    xp: 20
  },
  {
    id: 'sql-52',
    concept: 'WHERE',
    diff: 'Débutant',
    prompt: 'Récupérez tous les achats effectués par Pierre.',
    hint: "Filtrez achat sur client = 'Pierre'.",
    solution: "SELECT * FROM achat WHERE client = 'Pierre';",
    explanation: 'Sélectionne les achats associés au client Pierre.',
    xp: 20
  },
  {
    id: 'sql-53',
    concept: 'WHERE',
    diff: 'Débutant',
    prompt: 'Listez les achats dont le tarif est strictement supérieur à 50.',
    hint: 'Filtrez achat sur tarif > 50.',
    solution: 'SELECT * FROM achat WHERE tarif > 50;',
    explanation: 'Retient les achats dépassant 50.',
    xp: 20
  },
  {
    id: 'sql-54',
    concept: 'ORDER BY',
    diff: 'Débutant',
    prompt: 'Affichez le client, le tarif et la date de chaque achat, du tarif le plus élevé au plus faible.',
    hint: 'Triez achat sur tarif en ordre décroissant.',
    solution: 'SELECT client, tarif, date FROM achat ORDER BY tarif DESC;',
    explanation: 'Classe les achats par montant décroissant.',
    xp: 20
  },
  {
    id: 'sql-55',
    concept: 'ORDER BY',
    diff: 'Intermédiaire',
    prompt: 'Affichez toutes les colonnes de achat triées chronologiquement de la plus ancienne à la plus récente.',
    hint: 'Triez sur date en ordre croissant.',
    solution: 'SELECT * FROM achat ORDER BY date ASC;',
    explanation: 'Trie les achats par date croissante.',
    xp: 25
  },
  {
    id: 'sql-56',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Comptez combien d’achats a effectué chaque client.',
    hint: 'Regroupez par client et comptez les lignes.',
    solution: 'SELECT client, COUNT(*) FROM achat GROUP BY client;',
    explanation: 'Dénombre les achats par client.',
    xp: 30
  },
  {
    id: 'sql-57',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Calculez le tarif moyen des achats pour chaque client.',
    hint: 'Regroupez par client et calculez la moyenne de tarif.',
    solution: 'SELECT client, AVG(tarif) FROM achat GROUP BY client;',
    explanation: 'Calcule la moyenne de tarif par client.',
    xp: 30
  },
  {
    id: 'sql-58',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez le nom, la catégorie et le stock de chaque produit.',
    hint: 'Projetez nom_prod, categorie et stock depuis produit.',
    solution: 'SELECT nom_prod, categorie, stock FROM produit;',
    explanation: 'Affiche les informations principales de chaque produit.',
    xp: 20
  },
  {
    id: 'sql-59',
    concept: 'WHERE',
    diff: 'Débutant',
    prompt: 'Récupérez les produits dont le prix est strictement inférieur à 80.',
    hint: 'Filtrez produit sur prix < 80.',
    solution: 'SELECT * FROM produit WHERE prix < 80;',
    explanation: 'Sélectionne les produits coûtant moins de 80.',
    xp: 20
  },
  {
    id: 'sql-60',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Affichez le nom et le stock des accessoires encore disponibles en stock.',
    hint: 'Combinez le filtre sur categorie et un stock strictement positif.',
    solution: "SELECT nom_prod, stock FROM produit WHERE categorie = 'Accessoires' AND stock > 0;",
    explanation: 'Retient les accessoires ayant au moins une unité en stock.',
    xp: 25
  },
  {
    id: 'sql-61',
    concept: 'ORDER BY',
    diff: 'Intermédiaire',
    prompt: 'Affichez le nom et le stock de chaque produit du stock le plus important au plus faible.',
    hint: 'Triez produit sur stock décroissant.',
    solution: 'SELECT nom_prod, stock FROM produit ORDER BY stock DESC;',
    explanation: 'Classe les produits par stock décroissant.',
    xp: 25
  },
  {
    id: 'sql-62',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Calculez la quantité totale en stock par catégorie de produit.',
    hint: 'Regroupez par categorie et cumulez stock.',
    solution: 'SELECT categorie, SUM(stock) FROM produit GROUP BY categorie;',
    explanation: 'Additionne les quantités en stock pour chaque catégorie.',
    xp: 30
  },
  {
    id: 'sql-63',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Calculez le prix moyen pratiqué dans chaque catégorie de produit.',
    hint: 'Regroupez par categorie et calculez la moyenne de prix.',
    solution: 'SELECT categorie, AVG(prix) FROM produit GROUP BY categorie;',
    explanation: 'Calcule le prix moyen par catégorie.',
    xp: 30
  },
  {
    id: 'sql-64',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez l’identifiant, le client, le statut et le montant total de chaque commande.',
    hint: 'Projetez id_cmd, client, statut_cmd et total_cmd depuis commande.',
    solution: 'SELECT id_cmd, client, statut_cmd, total_cmd FROM commande;',
    explanation: 'Sélectionne les champs clés de chaque commande.',
    xp: 20
  },
  {
    id: 'sql-65',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Récupérez toutes les commandes qui ont déjà été livrées.',
    hint: "Filtrez commande sur statut_cmd = 'Livré'.",
    solution: "SELECT * FROM commande WHERE statut_cmd = 'Livré';",
    explanation: 'Ne garde que les commandes au statut Livré.',
    xp: 25
  },
  {
    id: 'sql-66',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Comptez le nombre total de commandes passées par chaque client.',
    hint: 'Regroupez par client et comptez les commandes.',
    solution: 'SELECT client, COUNT(*) FROM commande GROUP BY client;',
    explanation: 'Compte le nombre de commandes pour chaque client.',
    xp: 30
  },
  {
    id: 'sql-67',
    concept: 'JOIN',
    diff: 'Avancé',
    prompt: 'Affichez pour chaque ligne de commande l’identifiant de commande, le client et le nom du produit.',
    hint: 'Reliez ligne_commande à commande et à produit.',
    solution: 'SELECT ligne_commande.id_cmd, commande.client, produit.nom_prod FROM ligne_commande JOIN commande ON ligne_commande.id_cmd = commande.id_cmd JOIN produit ON ligne_commande.id_prod = produit.id_prod;',
    explanation: 'Croise les lignes de commande avec les commandes et les produits.',
    xp: 40
  },
  {
    id: 'sql-68',
    concept: 'JOIN',
    diff: 'Avancé',
    prompt: 'Affichez pour chaque ligne de commande le nom du produit, la quantité et le prix unitaire.',
    hint: 'Joignez ligne_commande et produit sur id_prod.',
    solution: 'SELECT produit.nom_prod, ligne_commande.quantite, ligne_commande.prix_unit FROM ligne_commande JOIN produit ON ligne_commande.id_prod = produit.id_prod;',
    explanation: 'Associe chaque ligne de commande au libellé du produit.',
    xp: 35
  },
  {
    id: 'sql-69',
    concept: 'GROUP BY',
    diff: 'Avancé',
    prompt: 'Calculez la quantité totale commandée pour chaque identifiant de produit.',
    hint: 'Regroupez par id_prod et additionnez quantite.',
    solution: 'SELECT id_prod, SUM(quantite) FROM ligne_commande GROUP BY id_prod;',
    explanation: 'Cumule les quantités vendues par produit.',
    xp: 35
  },
  {
    id: 'sql-70',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Récupérez toutes les colonnes et lignes de la table utilisateur.',
    hint: 'Sélectionnez toutes les colonnes de utilisateur.',
    solution: 'SELECT * FROM utilisateur;',
    explanation: 'Affiche l’ensemble des données de la table utilisateur.',
    xp: 20
  },
  {
    id: 'sql-71',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Affichez le nom, le prénom et l’âge des utilisateurs de moins de 30 ans.',
    hint: 'Filtrez utilisateur sur Age < 30.',
    solution: 'SELECT Nom, Prenom, Age FROM utilisateur WHERE Age < 30;',
    explanation: 'Retient les utilisateurs dont l’âge est strictement inférieur à 30.',
    xp: 25
  },
  {
    id: 'sql-72',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Comptez combien d’utilisateurs se trouvent dans chaque ville.',
    hint: 'Regroupez par Ville et comptez les lignes.',
    solution: 'SELECT Ville, COUNT(*) FROM utilisateur GROUP BY Ville;',
    explanation: 'Dénombre les utilisateurs par ville.',
    xp: 30
  },
  {
    id: 'sql-73',
    concept: 'ORDER BY',
    diff: 'Intermédiaire',
    prompt: 'Affichez le nom, le prénom et l’âge des utilisateurs du plus âgé au plus jeune.',
    hint: 'Triez utilisateur sur Age en ordre décroissant.',
    solution: 'SELECT Nom, Prenom, Age FROM utilisateur ORDER BY Age DESC;',
    explanation: 'Classe les utilisateurs par âge décroissant.',
    xp: 25
  },
  {
    id: 'sql-74',
    concept: 'JOIN',
    diff: 'Expert',
    prompt: 'Affichez pour chaque ligne de commande le client, le statut de commande, le nom du produit et le prix unitaire.',
    hint: 'Reliez ligne_commande à commande et à produit.',
    solution: 'SELECT commande.client, commande.statut_cmd, produit.nom_prod, ligne_commande.prix_unit FROM ligne_commande JOIN commande ON ligne_commande.id_cmd = commande.id_cmd JOIN produit ON ligne_commande.id_prod = produit.id_prod;',
    explanation: 'Fournit une vue détaillée combinant commande, statut et produit.',
    xp: 45
  },
  {
    id: 'sql-75',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez le titre, l’année et le genre de chaque livre.',
    hint: 'Projetez titre, annee et genre depuis livre.',
    solution: 'SELECT titre, annee, genre FROM livre;',
    explanation: 'Sélectionne les informations principales des livres.',
    xp: 20
  },
  {
    id: 'sql-76',
    concept: 'WHERE',
    diff: 'Débutant',
    prompt: 'Récupérez tous les ouvrages relevant du genre Roman.',
    hint: "Filtrez livre sur genre = 'Roman'.",
    solution: "SELECT * FROM livre WHERE genre = 'Roman';",
    explanation: 'Retient les livres de genre Roman.',
    xp: 20
  },
  {
    id: 'sql-77',
    concept: 'WHERE',
    diff: 'Débutant',
    prompt: 'Affichez le titre et l’année des livres publiés avant 1900.',
    hint: 'Filtrez livre sur annee < 1900.',
    solution: 'SELECT titre, annee FROM livre WHERE annee < 1900;',
    explanation: 'Sélectionne les ouvrages antérieurs à 1900.',
    xp: 20
  },
  {
    id: 'sql-78',
    concept: 'ORDER BY',
    diff: 'Débutant',
    prompt: 'Affichez le titre et l’année des livres par ordre chronologique croissant.',
    hint: 'Triez livre sur annee en ordre croissant.',
    solution: 'SELECT titre, annee FROM livre ORDER BY annee ASC;',
    explanation: 'Classe les livres de l’année la plus ancienne à la plus récente.',
    xp: 20
  },
  {
    id: 'sql-79',
    concept: 'ORDER BY',
    diff: 'Intermédiaire',
    prompt: 'Affichez le titre et l’année des livres de la parution la plus récente à la plus ancienne.',
    hint: 'Triez livre sur annee en ordre décroissant.',
    solution: 'SELECT titre, annee FROM livre ORDER BY annee DESC;',
    explanation: 'Trie les livres par année décroissante.',
    xp: 25
  },
  {
    id: 'sql-80',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Comptez le nombre de livres disponibles par genre.',
    hint: 'Regroupez par genre et comptez les livres.',
    solution: 'SELECT genre, COUNT(*) FROM livre GROUP BY genre;',
    explanation: 'Dénombre les livres selon leur genre.',
    xp: 30
  },
  {
    id: 'sql-81',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Comptez le nombre de livres répertoriés pour chaque identifiant d’auteur.',
    hint: 'Regroupez par id_auteur et comptez les lignes.',
    solution: 'SELECT id_auteur, COUNT(*) FROM livre GROUP BY id_auteur;',
    explanation: 'Compte les ouvrages par identifiant d’auteur.',
    xp: 30
  },
  {
    id: 'sql-82',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Récupérez toutes les colonnes et lignes de la table auteur.',
    hint: 'Sélectionnez toutes les colonnes de auteur.',
    solution: 'SELECT * FROM auteur;',
    explanation: 'Affiche l’ensemble des auteurs.',
    xp: 20
  },
  {
    id: 'sql-83',
    concept: 'WHERE',
    diff: 'Débutant',
    prompt: 'Affichez le nom et le prénom des auteurs associés à la France.',
    hint: "Filtrez auteur sur pays_auteur = 'France'.",
    solution: "SELECT nom_auteur, prenom_auteur FROM auteur WHERE pays_auteur = 'France';",
    explanation: 'Sélectionne les auteurs de pays France.',
    xp: 20
  },
  {
    id: 'sql-84',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez le lecteur, la date d’emprunt et l’indicateur de rendu pour chaque emprunt.',
    hint: 'Projetez lecteur, date_emprunt et rendu depuis emprunt.',
    solution: 'SELECT lecteur, date_emprunt, rendu FROM emprunt;',
    explanation: 'Sélectionne les informations essentielles des emprunts.',
    xp: 20
  },
  {
    id: 'sql-85',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Repérez les emprunts qui n’ont pas encore été rendus.',
    hint: 'Filtrez emprunt sur rendu = 0.',
    solution: 'SELECT * FROM emprunt WHERE rendu = 0;',
    explanation: 'Retient les emprunts non rendus.',
    xp: 25
  },
  {
    id: 'sql-86',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Repérez les emprunts déjà restitués.',
    hint: 'Filtrez emprunt sur rendu = 1.',
    solution: 'SELECT * FROM emprunt WHERE rendu = 1;',
    explanation: 'Retient les emprunts dont rendu vaut 1.',
    xp: 25
  },
  {
    id: 'sql-87',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Comptez combien d’emprunts a réalisés chaque lecteur.',
    hint: 'Regroupez par lecteur et comptez les lignes.',
    solution: 'SELECT lecteur, COUNT(*) FROM emprunt GROUP BY lecteur;',
    explanation: 'Dénombre les emprunts par lecteur.',
    xp: 30
  },
  {
    id: 'sql-88',
    concept: 'JOIN',
    diff: 'Avancé',
    prompt: 'Affichez le titre, le genre, le nom et le prénom de l’auteur pour chaque livre.',
    hint: 'Joignez livre et auteur sur id_auteur.',
    solution: 'SELECT livre.titre, livre.genre, auteur.nom_auteur, auteur.prenom_auteur FROM livre JOIN auteur ON livre.id_auteur = auteur.id_auteur;',
    explanation: 'Relie chaque livre à l’identité complète de son auteur.',
    xp: 35
  },
  {
    id: 'sql-89',
    concept: 'JOIN',
    diff: 'Avancé',
    prompt: 'Listez le lecteur, le titre du livre et la date d’emprunt pour les exemplaires non encore rendus.',
    hint: 'Joignez emprunt et livre sur id_livre puis filtrez les emprunts non rendus.',
    solution: 'SELECT emprunt.lecteur, livre.titre, emprunt.date_emprunt FROM emprunt JOIN livre ON emprunt.id_livre = livre.id_livre WHERE emprunt.rendu = 0;',
    explanation: 'Combine jointure emprunt/livre et filtre sur rendu = 0.',
    xp: 40
  },
  {
    id: 'sql-90',
    concept: 'JOIN',
    diff: 'Expert',
    prompt: 'Affichez pour chaque emprunt le titre du livre, le nom de l’auteur et le lecteur.',
    hint: 'Reliez emprunt à livre puis livre à auteur.',
    solution: 'SELECT livre.titre, auteur.nom_auteur, emprunt.lecteur FROM emprunt JOIN livre ON emprunt.id_livre = livre.id_livre JOIN auteur ON livre.id_auteur = auteur.id_auteur;',
    explanation: 'Jointure triple reliant emprunt, livre et auteur.',
    xp: 45
  },
  {
    id: 'sql-91',
    concept: 'ORDER BY',
    diff: 'Intermédiaire',
    prompt: 'Affichez le lecteur et la date d’emprunt des plus récents aux plus anciens.',
    hint: 'Triez emprunt sur date_emprunt en ordre décroissant.',
    solution: 'SELECT lecteur, date_emprunt FROM emprunt ORDER BY date_emprunt DESC;',
    explanation: 'Classe les emprunts par date décroissante.',
    xp: 25
  },
  {
    id: 'sql-92',
    concept: 'WHERE',
    diff: 'Expert',
    prompt: 'Retrouvez le titre et l’année des livres de l’auteur 1 publiés après 1830.',
    hint: 'Combinez id_auteur = 1 et annee > 1830.',
    solution: 'SELECT titre, annee FROM livre WHERE id_auteur = 1 AND annee > 1830;',
    explanation: 'Filtre les ouvrages d’un auteur précis après une année donnée.',
    xp: 35
  },
  {
    id: 'sql-93',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez le nom, le prénom, la promotion et la moyenne de chaque étudiant.',
    hint: 'Projetez nom_etud, prenom_etud, promo et moyenne depuis etudiant.',
    solution: 'SELECT nom_etud, prenom_etud, promo, moyenne FROM etudiant;',
    explanation: 'Sélectionne les informations principales des étudiants.',
    xp: 20
  },
  {
    id: 'sql-94',
    concept: 'WHERE',
    diff: 'Débutant',
    prompt: 'Récupérez les étudiants ayant une moyenne d’au moins 14.',
    hint: 'Filtrez etudiant sur moyenne >= 14.',
    solution: 'SELECT * FROM etudiant WHERE moyenne >= 14;',
    explanation: 'Retient les étudiants dont la moyenne est supérieure ou égale à 14.',
    xp: 20
  },
  {
    id: 'sql-95',
    concept: 'WHERE',
    diff: 'Débutant',
    prompt: 'Affichez le nom, le prénom et la moyenne des étudiants de la promotion BTS SIO 2.',
    hint: "Filtrez etudiant sur promo = 'BTS SIO 2'.",
    solution: "SELECT nom_etud, prenom_etud, moyenne FROM etudiant WHERE promo = 'BTS SIO 2';",
    explanation: 'Sélectionne les étudiants appartenant à la promotion BTS SIO 2.',
    xp: 20
  },
  {
    id: 'sql-96',
    concept: 'ORDER BY',
    diff: 'Débutant',
    prompt: 'Affichez le nom et la moyenne des étudiants de la moyenne la plus faible à la plus élevée.',
    hint: 'Triez etudiant sur moyenne en ordre croissant.',
    solution: 'SELECT nom_etud, moyenne FROM etudiant ORDER BY moyenne ASC;',
    explanation: 'Classe les étudiants par moyenne croissante.',
    xp: 20
  },
  {
    id: 'sql-97',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Calculez la moyenne des notes moyennes par promotion.',
    hint: 'Regroupez par promo et calculez la moyenne de moyenne.',
    solution: 'SELECT promo, AVG(moyenne) FROM etudiant GROUP BY promo;',
    explanation: 'Agrège la moyenne par promotion.',
    xp: 30
  },
  {
    id: 'sql-98',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Comptez l’effectif étudiant de chaque promotion.',
    hint: 'Regroupez par promo et comptez les lignes.',
    solution: 'SELECT promo, COUNT(*) FROM etudiant GROUP BY promo;',
    explanation: 'Dénombre les étudiants par promotion.',
    xp: 30
  },
  {
    id: 'sql-99',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez l’intitulé, le nombre de crédits et le volume horaire de chaque cours.',
    hint: 'Projetez intitule, credits et volume_h depuis cours.',
    solution: 'SELECT intitule, credits, volume_h FROM cours;',
    explanation: 'Sélectionne les caractéristiques principales de chaque cours.',
    xp: 20
  },
  {
    id: 'sql-100',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Récupérez les cours dont le volume horaire est d’au moins 48 heures.',
    hint: 'Filtrez cours sur volume_h >= 48.',
    solution: 'SELECT * FROM cours WHERE volume_h >= 48;',
    explanation: 'Retient les cours ayant un volume horaire d’au moins 48.',
    xp: 25
  },
  {
    id: 'sql-101',
    concept: 'ORDER BY',
    diff: 'Intermédiaire',
    prompt: 'Affichez l’intitulé et le volume horaire des cours du plus grand volume au plus petit.',
    hint: 'Triez cours sur volume_h décroissant.',
    solution: 'SELECT intitule, volume_h FROM cours ORDER BY volume_h DESC;',
    explanation: 'Classe les cours par volume horaire décroissant.',
    xp: 25
  },
  {
    id: 'sql-102',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Déterminez la note la plus haute obtenue pour chaque identifiant de cours.',
    hint: 'Regroupez par id_cours et prenez le maximum de note.',
    solution: 'SELECT id_cours, MAX(note) FROM inscription GROUP BY id_cours;',
    explanation: 'Calcule la note maximale par cours.',
    xp: 30
  },
  {
    id: 'sql-103',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Déterminez la note la plus basse obtenue pour chaque identifiant de cours.',
    hint: 'Regroupez par id_cours et prenez le minimum de note.',
    solution: 'SELECT id_cours, MIN(note) FROM inscription GROUP BY id_cours;',
    explanation: 'Calcule la note minimale par cours.',
    xp: 30
  },
  {
    id: 'sql-104',
    concept: 'JOIN',
    diff: 'Avancé',
    prompt: 'Affichez pour chaque inscription le nom et le prénom de l’étudiant ainsi que sa note.',
    hint: 'Joignez inscription et etudiant sur id_etud.',
    solution: 'SELECT etudiant.nom_etud, etudiant.prenom_etud, inscription.note FROM inscription JOIN etudiant ON inscription.id_etud = etudiant.id_etud;',
    explanation: 'Associe chaque note d’inscription à l’étudiant concerné.',
    xp: 35
  },
  {
    id: 'sql-105',
    concept: 'JOIN',
    diff: 'Avancé',
    prompt: 'Affichez pour chaque inscription l’intitulé du cours et la note.',
    hint: 'Joignez inscription et cours sur id_cours.',
    solution: 'SELECT cours.intitule, inscription.note FROM inscription JOIN cours ON inscription.id_cours = cours.id_cours;',
    explanation: 'Associe chaque note à l’intitulé du cours.',
    xp: 35
  },
  {
    id: 'sql-106',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Récupérez les inscriptions dont la note est supérieure ou égale à 15.',
    hint: 'Filtrez inscription sur note >= 15.',
    solution: 'SELECT * FROM inscription WHERE note >= 15;',
    explanation: 'Retient les notes d’au moins 15.',
    xp: 25
  },
  {
    id: 'sql-107',
    concept: 'JOIN',
    diff: 'Expert',
    prompt: 'Affichez le nom, la promotion, l’intitulé du cours et la note pour les inscriptions notées au moins 14.',
    hint: 'Reliez inscription à etudiant et à cours, puis filtrez les notes >= 14.',
    solution: 'SELECT etudiant.nom_etud, etudiant.promo, cours.intitule, inscription.note FROM inscription JOIN etudiant ON inscription.id_etud = etudiant.id_etud JOIN cours ON inscription.id_cours = cours.id_cours WHERE inscription.note >= 14;',
    explanation: 'Combine jointure triple et filtre sur la note.',
    xp: 45
  },
  {
    id: 'sql-108',
    concept: 'GROUP BY',
    diff: 'Avancé',
    prompt: 'Comptez le nombre d’inscriptions enregistrées pour chaque identifiant d’étudiant.',
    hint: 'Regroupez par id_etud et comptez les lignes.',
    solution: 'SELECT id_etud, COUNT(*) FROM inscription GROUP BY id_etud;',
    explanation: 'Dénombre les inscriptions par étudiant.',
    xp: 35
  },
  {
    id: 'sql-109',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Récupérez toutes les colonnes et lignes de la table agence.',
    hint: 'Sélectionnez toutes les colonnes de agence.',
    solution: 'SELECT * FROM agence;',
    explanation: 'Affiche l’ensemble des agences.',
    xp: 20
  },
  {
    id: 'sql-110',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez le nom et le responsable de chaque département.',
    hint: 'Projetez nom_dept et responsable depuis departement.',
    solution: 'SELECT nom_dept, responsable FROM departement;',
    explanation: 'Sélectionne le nom et le responsable de chaque département.',
    xp: 20
  },
  {
    id: 'sql-111',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Récupérez les départements disposant d’un budget d’au moins 90000.',
    hint: 'Filtrez departement sur budget >= 90000.',
    solution: 'SELECT * FROM departement WHERE budget >= 90000;',
    explanation: 'Retient les départements dont le budget est au moins égal à 90000.',
    xp: 25
  },
  {
    id: 'sql-112',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Récupérez toutes les colonnes et lignes de la table affectation.',
    hint: 'Sélectionnez toutes les colonnes de affectation.',
    solution: 'SELECT * FROM affectation;',
    explanation: 'Affiche l’ensemble des affectations.',
    xp: 20
  },
  {
    id: 'sql-113',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Récupérez les affectations dépassant strictement 100 heures.',
    hint: 'Filtrez affectation sur heures > 100.',
    solution: 'SELECT * FROM affectation WHERE heures > 100;',
    explanation: 'Retient les affectations de plus de 100 heures.',
    xp: 25
  },
  {
    id: 'sql-114',
    concept: 'ORDER BY',
    diff: 'Intermédiaire',
    prompt: 'Affichez toutes les affectations triées du plus grand nombre d’heures au plus petit.',
    hint: 'Triez affectation sur heures en ordre décroissant.',
    solution: 'SELECT * FROM affectation ORDER BY heures DESC;',
    explanation: 'Classe les affectations par volume horaire décroissant.',
    xp: 25
  },
  {
    id: 'sql-115',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Récupérez toutes les colonnes et lignes de la table produit.',
    hint: 'Sélectionnez toutes les colonnes de produit.',
    solution: 'SELECT * FROM produit;',
    explanation: 'Affiche l’ensemble des produits.',
    xp: 20
  },
  {
    id: 'sql-116',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Récupérez toutes les colonnes et lignes de la table commande.',
    hint: 'Sélectionnez toutes les colonnes de commande.',
    solution: 'SELECT * FROM commande;',
    explanation: 'Affiche l’ensemble des commandes.',
    xp: 20
  },
  {
    id: 'sql-117',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Récupérez toutes les colonnes et lignes de la table ligne_commande.',
    hint: 'Sélectionnez toutes les colonnes de ligne_commande.',
    solution: 'SELECT * FROM ligne_commande;',
    explanation: 'Affiche l’ensemble des lignes de commande.',
    xp: 20
  },
  {
    id: 'sql-118',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Récupérez les lignes de commande dont le prix unitaire dépasse strictement 70.',
    hint: 'Filtrez ligne_commande sur prix_unit > 70.',
    solution: 'SELECT * FROM ligne_commande WHERE prix_unit > 70;',
    explanation: 'Retient les lignes de commande au prix unitaire supérieur à 70.',
    xp: 25
  },
  {
    id: 'sql-119',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Récupérez toutes les colonnes et lignes de la table livre.',
    hint: 'Sélectionnez toutes les colonnes de livre.',
    solution: 'SELECT * FROM livre;',
    explanation: 'Affiche l’ensemble des livres.',
    xp: 20
  },
  {
    id: 'sql-120',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Récupérez toutes les colonnes et lignes de la table emprunt.',
    hint: 'Sélectionnez toutes les colonnes de emprunt.',
    solution: 'SELECT * FROM emprunt;',
    explanation: 'Affiche l’ensemble des emprunts.',
    xp: 20
  },
  {
    id: 'sql-121',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Récupérez toutes les colonnes et lignes de la table etudiant.',
    hint: 'Sélectionnez toutes les colonnes de etudiant.',
    solution: 'SELECT * FROM etudiant;',
    explanation: 'Affiche l’ensemble des étudiants.',
    xp: 20
  },
  {
    id: 'sql-122',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Récupérez toutes les colonnes et lignes de la table cours.',
    hint: 'Sélectionnez toutes les colonnes de cours.',
    solution: 'SELECT * FROM cours;',
    explanation: 'Affiche l’ensemble des cours.',
    xp: 20
  },
  {
    id: 'sql-123',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Récupérez toutes les colonnes et lignes de la table inscription.',
    hint: 'Sélectionnez toutes les colonnes de inscription.',
    solution: 'SELECT * FROM inscription;',
    explanation: 'Affiche l’ensemble des inscriptions.',
    xp: 20
  },
  {
    id: 'sql-124',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Récupérez les achats réalisés à partir du 1er juin 2012 inclus.',
    hint: "Filtrez achat sur date >= '2012-06-01'.",
    solution: "SELECT * FROM achat WHERE date >= '2012-06-01';",
    explanation: 'Retient les achats à compter de la date indiquée.',
    xp: 25
  },
  {
    id: 'sql-125',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Récupérez les commandes dont le montant total est strictement supérieur à 120.',
    hint: 'Filtrez commande sur total_cmd > 120.',
    solution: 'SELECT * FROM commande WHERE total_cmd > 120;',
    explanation: 'Retient les commandes dépassant 120.',
    xp: 25
  },
  {
    id: 'sql-126',
    concept: 'ORDER BY',
    diff: 'Intermédiaire',
    prompt: 'Affichez le client, la date et le montant total des commandes du montant le plus haut au plus bas.',
    hint: 'Triez commande sur total_cmd en ordre décroissant.',
    solution: 'SELECT client, date_cmd, total_cmd FROM commande ORDER BY total_cmd DESC;',
    explanation: 'Classe les commandes par montant total décroissant.',
    xp: 25
  },
  {
    id: 'sql-127',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Récupérez les étudiants dont la moyenne est strictement inférieure à 13.',
    hint: 'Filtrez etudiant sur moyenne < 13.',
    solution: 'SELECT * FROM etudiant WHERE moyenne < 13;',
    explanation: 'Retient les étudiants ayant une moyenne sous le seuil de 13.',
    xp: 25
  },
  {
    id: 'sql-128',
    concept: 'ORDER BY',
    diff: 'Intermédiaire',
    prompt: 'Affichez l’intitulé et le nombre de crédits des cours du plus grand nombre de crédits au plus petit.',
    hint: 'Triez cours sur credits en ordre décroissant.',
    solution: 'SELECT intitule, credits FROM cours ORDER BY credits DESC;',
    explanation: 'Classe les cours par crédits décroissants.',
    xp: 25
  },
  {
    id: 'sql-129',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Affichez le nom et le pays des auteurs qui ne sont pas associés à la France.',
    hint: 'Excluez la valeur France sur pays_auteur.',
    solution: "SELECT nom_auteur, pays_auteur FROM auteur WHERE pays_auteur <> 'France';",
    explanation: 'Filtre les auteurs dont le pays diffère de France.',
    xp: 25
  },
  {
    id: 'sql-130',
    concept: 'JOIN',
    diff: 'Expert',
    prompt: 'Affichez le titre, le budget de chaque projet et le nom de son département.',
    hint: 'Joignez projet et departement sur id_dept.',
    solution: 'SELECT projet.titre, projet.budget_proj, departement.nom_dept FROM projet JOIN departement ON projet.id_dept = departement.id_dept;',
    explanation: 'Croise chaque projet avec son budget et son département.',
    xp: 40
  }
];

export const DDL_EXERCISES = [
  // --- 28 CREATE TABLE (Débutant, Intermédiaire, Avancé, Expert) ---
  {
    id: 'ddl-1',
    cat: 'CREATE TABLE',
    diff: 'Débutant',
    prompt: 'Créez la table Categorie contenant un identifiant entier clé primaire (id_cat) et un libellé obligatoire (libelle).',
    hint: 'Utilisez CREATE TABLE Categorie avec PRIMARY KEY et NOT NULL.',
    solution: 'CREATE TABLE Categorie (id_cat INT PRIMARY KEY, libelle VARCHAR(100) NOT NULL);',
    explanation: 'Définit une table simple avec clé primaire et libellé non nul.',
    xp: 20
  },
  {
    id: 'ddl-2',
    cat: 'CREATE TABLE',
    diff: 'Débutant',
    prompt: 'Créez la table Salle avec id_salle (clé primaire entière), nom_salle et capacite entière.',
    hint: 'Précisez les types INT et VARCHAR(100) ainsi que PRIMARY KEY.',
    solution: 'CREATE TABLE Salle (id_salle INT PRIMARY KEY, nom_salle VARCHAR(100) NOT NULL, capacite INT);',
    explanation: 'Crée la structure de base de la table Salle.',
    xp: 20
  },
  {
    id: 'ddl-3',
    cat: 'CREATE TABLE',
    diff: 'Débutant',
    prompt: 'Créez la table Fournisseur avec id_fourn (clé primaire entière), nom_fourn et ville.',
    hint: 'Déclarez les colonnes et la clé primaire id_fourn.',
    solution: 'CREATE TABLE Fournisseur (id_fourn INT PRIMARY KEY, nom_fourn VARCHAR(100) NOT NULL, ville VARCHAR(100));',
    explanation: 'Définit la table Fournisseur avec son identifiant principal.',
    xp: 20
  },
  {
    id: 'ddl-4',
    cat: 'CREATE TABLE',
    diff: 'Débutant',
    prompt: 'Créez la table Marque comportant id_marque (clé primaire entière) et nom_marque unique.',
    hint: 'Ajoutez la contrainte UNIQUE sur nom_marque.',
    solution: 'CREATE TABLE Marque (id_marque INT PRIMARY KEY, nom_marque VARCHAR(100) NOT NULL UNIQUE);',
    explanation: 'Empêche les doublons sur nom_marque grâce à UNIQUE.',
    xp: 25
  },
  {
    id: 'ddl-5',
    cat: 'CREATE TABLE',
    diff: 'Débutant',
    prompt: 'Créez la table Tache avec id_tache (clé primaire entière), titre et statut.',
    hint: 'Utilisez CREATE TABLE Tache avec un identifiant PRIMARY KEY.',
    solution: 'CREATE TABLE Tache (id_tache INT PRIMARY KEY, titre VARCHAR(100) NOT NULL, statut VARCHAR(100));',
    explanation: 'Crée une table Tache structurée pour suivre des tâches.',
    xp: 20
  },
  {
    id: 'ddl-6',
    cat: 'CREATE TABLE',
    diff: 'Débutant',
    prompt: 'Créez la table Evenement avec id_evt (clé primaire entière), titre et date_evt de type DATE.',
    hint: 'Employez le type DATE pour la colonne date_evt.',
    solution: 'CREATE TABLE Evenement (id_evt INT PRIMARY KEY, titre VARCHAR(100) NOT NULL, date_evt DATE);',
    explanation: 'Définit la table Evenement avec une colonne de date.',
    xp: 20
  },
  {
    id: 'ddl-7',
    cat: 'CREATE TABLE',
    diff: 'Débutant',
    prompt: 'Créez la table Tarif avec id_tarif (clé primaire entière), libelle et montant décimal DECIMAL(10,2).',
    hint: 'Utilisez DECIMAL(10,2) pour stocker un montant financier.',
    solution: 'CREATE TABLE Tarif (id_tarif INT PRIMARY KEY, libelle VARCHAR(100), montant DECIMAL(10,2) NOT NULL);',
    explanation: 'Définit un montant précis sur deux décimales avec DECIMAL(10,2).',
    xp: 25
  },
  {
    id: 'ddl-8',
    cat: 'CREATE TABLE',
    diff: 'Intermédiaire',
    prompt: 'Définissez la structure d’une table Projet comportant un identifiant clé primaire entier et un titre obligatoire.',
    hint: 'Créez la table Projet avec PRIMARY KEY et NOT NULL sur titre.',
    solution: 'CREATE TABLE Projet (id INT PRIMARY KEY, titre VARCHAR(100) NOT NULL);',
    explanation: 'Définit la table Projet avec sa clé primaire et l’obligation de renseigner le titre.',
    xp: 30
  },
  {
    id: 'ddl-9',
    cat: 'CREATE TABLE',
    diff: 'Intermédiaire',
    prompt: 'Créez la table Contrat avec id_contrat (clé primaire entière), date_debut (DATE) et salaire_mensuel (DECIMAL(10,2)).',
    hint: 'Combinez PRIMARY KEY, DATE et DECIMAL(10,2).',
    solution: 'CREATE TABLE Contrat (id_contrat INT PRIMARY KEY, date_debut DATE NOT NULL, salaire_mensuel DECIMAL(10,2));',
    explanation: 'Structure la table Contrat avec date de début et rémunération.',
    xp: 25
  },
  {
    id: 'ddl-10',
    cat: 'CREATE TABLE',
    diff: 'Intermédiaire',
    prompt: 'Créez la table Facture avec num_facture (clé primaire entière), client, montant_ttc (DECIMAL(10,2)) et date_facture (DATE).',
    hint: 'Précisez la clé primaire et les types adaptés à chaque colonne.',
    solution: 'CREATE TABLE Facture (num_facture INT PRIMARY KEY, client VARCHAR(100) NOT NULL, montant_ttc DECIMAL(10,2), date_facture DATE);',
    explanation: 'Crée la table Facture avec ses attributs essentiels.',
    xp: 30
  },
  {
    id: 'ddl-11',
    cat: 'CREATE TABLE',
    diff: 'Intermédiaire',
    prompt: 'Créez la table Article_Catalogue avec code_art (clé primaire entière), designation obligatoire et prix_ht décimal.',
    hint: 'Ajoutez NOT NULL sur la désignation et DECIMAL(10,2) sur le prix.',
    solution: 'CREATE TABLE Article_Catalogue (code_art INT PRIMARY KEY, designation VARCHAR(100) NOT NULL, prix_ht DECIMAL(10,2) NOT NULL);',
    explanation: 'Garantit la présence de la désignation et du prix hors taxes.',
    xp: 30
  },
  {
    id: 'ddl-12',
    cat: 'CREATE TABLE',
    diff: 'Intermédiaire',
    prompt: 'Créez la table Compte_Client avec id_compte (clé primaire entière), email unique et solde DECIMAL(10,2).',
    hint: 'Appliquez UNIQUE sur email.',
    solution: 'CREATE TABLE Compte_Client (id_compte INT PRIMARY KEY, email VARCHAR(100) UNIQUE NOT NULL, solde DECIMAL(10,2));',
    explanation: 'Assure l’unicité de l’adresse e-mail pour chaque compte client.',
    xp: 30
  },
  {
    id: 'ddl-13',
    cat: 'CREATE TABLE',
    diff: 'Intermédiaire',
    prompt: 'Créez la table Session_Formation avec id_session (clé primaire entière), intitule, date_debut (DATE) et places_max (INT).',
    hint: 'Déclarez les colonnes avec leurs types INT, VARCHAR et DATE.',
    solution: 'CREATE TABLE Session_Formation (id_session INT PRIMARY KEY, intitule VARCHAR(100) NOT NULL, date_debut DATE, places_max INT);',
    explanation: 'Modélise une session de formation avec sa date et sa capacité.',
    xp: 25
  },
  {
    id: 'ddl-14',
    cat: 'CREATE TABLE',
    diff: 'Intermédiaire',
    prompt: 'Créez la table Avis avec id_avis (clé primaire entière), note (INT) et commentaire (VARCHAR(100)).',
    hint: 'Utilisez PRIMARY KEY sur id_avis et INT sur note.',
    solution: 'CREATE TABLE Avis (id_avis INT PRIMARY KEY, note INT NOT NULL, commentaire VARCHAR(100));',
    explanation: 'Structure la table Avis pour enregistrer notes et commentaires.',
    xp: 25
  },
  {
    id: 'ddl-15',
    cat: 'CREATE TABLE',
    diff: 'Avancé',
    prompt: 'Créez la table Sous_Projet avec id_sp (clé primaire entière), titre et une clé étrangère id_projet référençant projet(id_projet).',
    hint: 'Utilisez FOREIGN KEY (id_projet) REFERENCES projet(id_projet).',
    solution: 'CREATE TABLE Sous_Projet (id_sp INT PRIMARY KEY, titre VARCHAR(100) NOT NULL, id_projet INT, FOREIGN KEY (id_projet) REFERENCES projet(id_projet));',
    explanation: 'Relie chaque sous-projet à un projet existant via une clé étrangère.',
    xp: 35
  },
  {
    id: 'ddl-16',
    cat: 'CREATE TABLE',
    diff: 'Avancé',
    prompt: 'Créez la table Exemplaire avec id_ex (clé primaire entière), etat et une clé étrangère id_livre référençant livre(id_livre).',
    hint: 'Déclarez FOREIGN KEY (id_livre) REFERENCES livre(id_livre).',
    solution: 'CREATE TABLE Exemplaire (id_ex INT PRIMARY KEY, etat VARCHAR(100), id_livre INT, FOREIGN KEY (id_livre) REFERENCES livre(id_livre));',
    explanation: 'Associe chaque exemplaire physique à un ouvrage de la table livre.',
    xp: 35
  },
  {
    id: 'ddl-17',
    cat: 'CREATE TABLE',
    diff: 'Avancé',
    prompt: 'Créez la table Paiement avec id_paiement (clé primaire entière), montant (DECIMAL(10,2)) et id_cmd référençant commande(id_cmd).',
    hint: 'Lie le paiement à commande(id_cmd) avec FOREIGN KEY et REFERENCES.',
    solution: 'CREATE TABLE Paiement (id_paiement INT PRIMARY KEY, montant DECIMAL(10,2) NOT NULL, id_cmd INT, FOREIGN KEY (id_cmd) REFERENCES commande(id_cmd));',
    explanation: 'Assure l’intégrité référentielle entre paiement et commande.',
    xp: 35
  },
  {
    id: 'ddl-18',
    cat: 'CREATE TABLE',
    diff: 'Avancé',
    prompt: 'Créez la table Evaluation avec id_eval (clé primaire entière), note (DECIMAL(10,2)) et id_etud référençant etudiant(id_etud).',
    hint: 'Référencez etudiant(id_etud) via FOREIGN KEY.',
    solution: 'CREATE TABLE Evaluation (id_eval INT PRIMARY KEY, note DECIMAL(10,2), id_etud INT, FOREIGN KEY (id_etud) REFERENCES etudiant(id_etud));',
    explanation: 'Rattache chaque évaluation à un étudiant de la table etudiant.',
    xp: 35
  },
  {
    id: 'ddl-19',
    cat: 'CREATE TABLE',
    diff: 'Avancé',
    prompt: 'Créez la table Mouvement_Stock avec id_mvt (clé primaire entière), quantite (INT), date_mvt (DATE) et id_prod référençant produit(id_prod).',
    hint: 'Ajoutez FOREIGN KEY (id_prod) REFERENCES produit(id_prod).',
    solution: 'CREATE TABLE Mouvement_Stock (id_mvt INT PRIMARY KEY, quantite INT NOT NULL, date_mvt DATE, id_prod INT, FOREIGN KEY (id_prod) REFERENCES produit(id_prod));',
    explanation: 'Trace les mouvements de stock liés à un produit.',
    xp: 35
  },
  {
    id: 'ddl-20',
    cat: 'CREATE TABLE',
    diff: 'Avancé',
    prompt: 'Créez la table Mission avec id_mission (clé primaire entière), intitule et id_dept référençant departement(id_dept).',
    hint: 'Déclarez la clé étrangère sur id_dept vers departement(id_dept).',
    solution: 'CREATE TABLE Mission (id_mission INT PRIMARY KEY, intitule VARCHAR(100) NOT NULL, id_dept INT, FOREIGN KEY (id_dept) REFERENCES departement(id_dept));',
    explanation: 'Lie chaque mission à un département existant.',
    xp: 35
  },
  {
    id: 'ddl-21',
    cat: 'CREATE TABLE',
    diff: 'Avancé',
    prompt: 'Créez la table Presence avec id_presence (clé primaire entière), date_cours (DATE) et id_cours référençant cours(id_cours).',
    hint: 'Ajoutez FOREIGN KEY (id_cours) REFERENCES cours(id_cours).',
    solution: 'CREATE TABLE Presence (id_presence INT PRIMARY KEY, date_cours DATE NOT NULL, id_cours INT, FOREIGN KEY (id_cours) REFERENCES cours(id_cours));',
    explanation: 'Rattache les relevés de présence à un cours.',
    xp: 35
  },
  {
    id: 'ddl-22',
    cat: 'CREATE TABLE',
    diff: 'Expert',
    prompt: 'Créez la table Affectation_Equipe avec id_ae (clé primaire entière), role, id_projet référençant projet(id_projet) et Id_employe référençant employer(Id).',
    hint: 'Définissez deux clés étrangères : vers projet(id_projet) et vers employer(Id).',
    solution: 'CREATE TABLE Affectation_Equipe (id_ae INT PRIMARY KEY, role VARCHAR(100), id_projet INT, Id_employe INT, FOREIGN KEY (id_projet) REFERENCES projet(id_projet), FOREIGN KEY (Id_employe) REFERENCES employer(Id));',
    explanation: 'Crée une table d’association à double clé étrangère.',
    xp: 45
  },
  {
    id: 'ddl-23',
    cat: 'CREATE TABLE',
    diff: 'Expert',
    prompt: 'Créez la table Retour_Emprunt avec id_retour (clé primaire entière), date_retour (DATE), etat_retour et id_emp référençant emprunt(id_emp).',
    hint: 'Ajoutez NOT NULL et FOREIGN KEY (id_emp) REFERENCES emprunt(id_emp).',
    solution: 'CREATE TABLE Retour_Emprunt (id_retour INT PRIMARY KEY, date_retour DATE NOT NULL, etat_retour VARCHAR(100), id_emp INT, FOREIGN KEY (id_emp) REFERENCES emprunt(id_emp));',
    explanation: 'Relie chaque retour à l’emprunt initial via id_emp.',
    xp: 40
  },
  {
    id: 'ddl-24',
    cat: 'CREATE TABLE',
    diff: 'Expert',
    prompt: 'Créez la table Remise_Commande avec id_remise (clé primaire entière), code_promo UNIQUE, montant_remise (DECIMAL(10,2)) et id_cmd référençant commande(id_cmd).',
    hint: 'Combinez UNIQUE sur code_promo et FOREIGN KEY sur id_cmd.',
    solution: 'CREATE TABLE Remise_Commande (id_remise INT PRIMARY KEY, code_promo VARCHAR(100) UNIQUE, montant_remise DECIMAL(10,2) NOT NULL, id_cmd INT, FOREIGN KEY (id_cmd) REFERENCES commande(id_cmd));',
    explanation: 'Combine contrainte UNIQUE et clé étrangère vers commande.',
    xp: 45
  },
  {
    id: 'ddl-25',
    cat: 'CREATE TABLE',
    diff: 'Expert',
    prompt: 'Créez la table Bulletin_Note avec id_bulletin (clé primaire entière), appreciation, id_etud référençant etudiant(id_etud) et id_cours référençant cours(id_cours).',
    hint: 'Ajoutez deux clés étrangères vers etudiant et cours.',
    solution: 'CREATE TABLE Bulletin_Note (id_bulletin INT PRIMARY KEY, appreciation VARCHAR(100), id_etud INT, id_cours INT, FOREIGN KEY (id_etud) REFERENCES etudiant(id_etud), FOREIGN KEY (id_cours) REFERENCES cours(id_cours));',
    explanation: 'Relie le bulletin à l’étudiant et au cours concernés.',
    xp: 45
  },
  {
    id: 'ddl-26',
    cat: 'CREATE TABLE',
    diff: 'Expert',
    prompt: 'Créez la table Historique_Salaire avec id_hist (clé primaire entière), ancien_salaire (DECIMAL(10,2)), nouveau_salaire (DECIMAL(10,2)), date_changement (DATE) et Id_emp référençant employer(Id).',
    hint: 'Déclarez les montants en DECIMAL(10,2), la date en DATE et la clé étrangère vers employer(Id).',
    solution: 'CREATE TABLE Historique_Salaire (id_hist INT PRIMARY KEY, ancien_salaire DECIMAL(10,2), nouveau_salaire DECIMAL(10,2) NOT NULL, date_changement DATE, Id_emp INT, FOREIGN KEY (Id_emp) REFERENCES employer(Id));',
    explanation: 'Historise l’évolution salariale d’un employé.',
    xp: 45
  },
  {
    id: 'ddl-27',
    cat: 'CREATE TABLE',
    diff: 'Expert',
    prompt: 'Créez la table Reservation_Salle avec id_resa (clé primaire entière), motif obligatoire, date_resa (DATE) et id_dept référençant departement(id_dept).',
    hint: 'Utilisez PRIMARY KEY, NOT NULL, DATE et FOREIGN KEY.',
    solution: 'CREATE TABLE Reservation_Salle (id_resa INT PRIMARY KEY, motif VARCHAR(100) NOT NULL, date_resa DATE NOT NULL, id_dept INT, FOREIGN KEY (id_dept) REFERENCES departement(id_dept));',
    explanation: 'Structure la réservation de salle rattachée à un département.',
    xp: 40
  },
  {
    id: 'ddl-28',
    cat: 'CREATE TABLE',
    diff: 'Expert',
    prompt: 'Créez la table Fiche_Achat_Detail avec id_detail (clé primaire entière), commentaire, id_achat référençant achat(id) et id_prod référençant produit(id_prod).',
    hint: 'Déclarez les clés étrangères vers achat(id) et produit(id_prod).',
    solution: 'CREATE TABLE Fiche_Achat_Detail (id_detail INT PRIMARY KEY, commentaire VARCHAR(100), id_achat INT, id_prod INT, FOREIGN KEY (id_achat) REFERENCES achat(id), FOREIGN KEY (id_prod) REFERENCES produit(id_prod));',
    explanation: 'Associe un détail complémentaire à un achat et un produit.',
    xp: 45
  },

  // --- 28 ALTER TABLE (ADD COLUMN, MODIFY COLUMN, DROP COLUMN, contraintes) ---
  {
    id: 'ddl-29',
    cat: 'ALTER TABLE',
    diff: 'Débutant',
    prompt: 'Ajoutez une colonne email (VARCHAR(100)) à la table employer.',
    hint: 'Utilisez ALTER TABLE employer ADD COLUMN email VARCHAR(100);',
    solution: 'ALTER TABLE employer ADD COLUMN email VARCHAR(100);',
    explanation: 'Ajoute une nouvelle colonne à la structure de la table employer.',
    xp: 20
  },
  {
    id: 'ddl-30',
    cat: 'ALTER TABLE',
    diff: 'Débutant',
    prompt: 'Ajoutez une colonne telephone (VARCHAR(100)) à la table utilisateur.',
    hint: 'Employez ALTER TABLE utilisateur ADD COLUMN telephone VARCHAR(100);',
    solution: 'ALTER TABLE utilisateur ADD COLUMN telephone VARCHAR(100);',
    explanation: 'Ajoute la colonne telephone sur utilisateur.',
    xp: 20
  },
  {
    id: 'ddl-31',
    cat: 'ALTER TABLE',
    diff: 'Débutant',
    prompt: 'Ajoutez une colonne remise (DECIMAL(10,2)) à la table achat.',
    hint: 'Utilisez ALTER TABLE achat ADD COLUMN remise DECIMAL(10,2);',
    solution: 'ALTER TABLE achat ADD COLUMN remise DECIMAL(10,2);',
    explanation: 'Ajoute une colonne décimale remise à la table achat.',
    xp: 20
  },
  {
    id: 'ddl-32',
    cat: 'ALTER TABLE',
    diff: 'Débutant',
    prompt: 'Ajoutez une colonne description (VARCHAR(100)) à la table produit.',
    hint: 'Utilisez ALTER TABLE produit ADD COLUMN description VARCHAR(100);',
    solution: 'ALTER TABLE produit ADD COLUMN description VARCHAR(100);',
    explanation: 'Ajoute la colonne description sur produit.',
    xp: 20
  },
  {
    id: 'ddl-33',
    cat: 'ALTER TABLE',
    diff: 'Débutant',
    prompt: 'Ajoutez une colonne date_embauche (DATE) à la table employer.',
    hint: 'Utilisez ADD COLUMN date_embauche DATE sur employer.',
    solution: 'ALTER TABLE employer ADD COLUMN date_embauche DATE;',
    explanation: 'Ajoute une colonne de type DATE à la table employer.',
    xp: 20
  },
  {
    id: 'ddl-34',
    cat: 'ALTER TABLE',
    diff: 'Débutant',
    prompt: 'Supprimez la colonne Code_postal de la table employer.',
    hint: 'Utilisez ALTER TABLE employer DROP COLUMN Code_postal;',
    solution: 'ALTER TABLE employer DROP COLUMN Code_postal;',
    explanation: 'Supprime la colonne Code_postal de la table employer.',
    xp: 25
  },
  {
    id: 'ddl-35',
    cat: 'ALTER TABLE',
    diff: 'Débutant',
    prompt: 'Supprimez la colonne pays_auteur de la table auteur.',
    hint: 'Utilisez ALTER TABLE auteur DROP COLUMN pays_auteur;',
    solution: 'ALTER TABLE auteur DROP COLUMN pays_auteur;',
    explanation: 'Retire la colonne pays_auteur de la table auteur.',
    xp: 25
  },
  {
    id: 'ddl-36',
    cat: 'ALTER TABLE',
    diff: 'Intermédiaire',
    prompt: 'Modifiez le type de la colonne Salaire dans employer en DECIMAL(10,2).',
    hint: 'Utilisez ALTER TABLE employer MODIFY COLUMN Salaire DECIMAL(10,2);',
    solution: 'ALTER TABLE employer MODIFY COLUMN Salaire DECIMAL(10,2);',
    explanation: 'Modifie la définition de la colonne Salaire.',
    xp: 25
  },
  {
    id: 'ddl-37',
    cat: 'ALTER TABLE',
    diff: 'Intermédiaire',
    prompt: 'Modifiez la colonne tarif dans achat pour qu’elle soit de type DECIMAL(10,2) NOT NULL.',
    hint: 'Employez MODIFY COLUMN tarif DECIMAL(10,2) NOT NULL.',
    solution: 'ALTER TABLE achat MODIFY COLUMN tarif DECIMAL(10,2) NOT NULL;',
    explanation: 'Rend la colonne tarif obligatoire avec le type DECIMAL(10,2).',
    xp: 30
  },
  {
    id: 'ddl-38',
    cat: 'ALTER TABLE',
    diff: 'Intermédiaire',
    prompt: 'Ajoutez une colonne adresse (VARCHAR(100)) à la table agence.',
    hint: 'Utilisez ALTER TABLE agence ADD COLUMN adresse VARCHAR(100);',
    solution: 'ALTER TABLE agence ADD COLUMN adresse VARCHAR(100);',
    explanation: 'Ajoute la colonne adresse sur la table agence.',
    xp: 25
  },
  {
    id: 'ddl-39',
    cat: 'ALTER TABLE',
    diff: 'Intermédiaire',
    prompt: 'Ajoutez une colonne code_isbn (VARCHAR(100)) à la table livre.',
    hint: 'Utilisez ALTER TABLE livre ADD COLUMN code_isbn VARCHAR(100);',
    solution: 'ALTER TABLE livre ADD COLUMN code_isbn VARCHAR(100);',
    explanation: 'Ajoute code_isbn à la table livre.',
    xp: 25
  },
  {
    id: 'ddl-40',
    cat: 'ALTER TABLE',
    diff: 'Intermédiaire',
    prompt: 'Modifiez la colonne budget dans departement pour qu’elle soit de type DECIMAL(10,2).',
    hint: 'Utilisez ALTER TABLE departement MODIFY COLUMN budget DECIMAL(10,2);',
    solution: 'ALTER TABLE departement MODIFY COLUMN budget DECIMAL(10,2);',
    explanation: 'Ajuste le type de budget dans departement.',
    xp: 25
  },
  {
    id: 'ddl-41',
    cat: 'ALTER TABLE',
    diff: 'Intermédiaire',
    prompt: 'Supprimez la colonne statut_cmd de la table commande.',
    hint: 'Utilisez ALTER TABLE commande DROP COLUMN statut_cmd;',
    solution: 'ALTER TABLE commande DROP COLUMN statut_cmd;',
    explanation: 'Supprime la colonne statut_cmd de commande.',
    xp: 25
  },
  {
    id: 'ddl-42',
    cat: 'ALTER TABLE',
    diff: 'Intermédiaire',
    prompt: 'Modifiez la colonne moyenne dans etudiant en DECIMAL(10,2).',
    hint: 'Utilisez ALTER TABLE etudiant MODIFY COLUMN moyenne DECIMAL(10,2);',
    solution: 'ALTER TABLE etudiant MODIFY COLUMN moyenne DECIMAL(10,2);',
    explanation: 'Modifie le type de la colonne moyenne sur etudiant.',
    xp: 25
  },
  {
    id: 'ddl-43',
    cat: 'ALTER TABLE',
    diff: 'Avancé',
    prompt: 'Ajoutez une colonne id_dept (INT) à la table employer et déclarez une clé étrangère vers departement(id_dept).',
    hint: 'Ajoutez la colonne puis la contrainte FOREIGN KEY (id_dept) REFERENCES departement(id_dept).',
    solution: 'ALTER TABLE employer ADD COLUMN id_dept INT, ADD FOREIGN KEY (id_dept) REFERENCES departement(id_dept);',
    explanation: 'Crée un lien de clé étrangère entre employer et departement.',
    xp: 35
  },
  {
    id: 'ddl-44',
    cat: 'ALTER TABLE',
    diff: 'Avancé',
    prompt: 'Ajoutez une contrainte UNIQUE sur nom_prod dans la table produit.',
    hint: 'Utilisez ALTER TABLE produit ADD UNIQUE (nom_prod);',
    solution: 'ALTER TABLE produit ADD UNIQUE (nom_prod);',
    explanation: 'Interdit deux produits de porter exactement le même nom.',
    xp: 35
  },
  {
    id: 'ddl-45',
    cat: 'ALTER TABLE',
    diff: 'Avancé',
    prompt: 'Ajoutez une colonne id_etud (INT) à la table emprunt avec une clé étrangère référençant etudiant(id_etud).',
    hint: 'Ajoutez id_etud puis FOREIGN KEY (id_etud) REFERENCES etudiant(id_etud).',
    solution: 'ALTER TABLE emprunt ADD COLUMN id_etud INT, ADD FOREIGN KEY (id_etud) REFERENCES etudiant(id_etud);',
    explanation: 'Associe chaque emprunt à un étudiant via clé étrangère.',
    xp: 35
  },
  {
    id: 'ddl-46',
    cat: 'ALTER TABLE',
    diff: 'Avancé',
    prompt: 'Modifiez la colonne intitule dans cours pour qu’elle soit obligatoire (VARCHAR(100) NOT NULL).',
    hint: 'Utilisez MODIFY COLUMN intitule VARCHAR(100) NOT NULL.',
    solution: 'ALTER TABLE cours MODIFY COLUMN intitule VARCHAR(100) NOT NULL;',
    explanation: 'Impose que chaque cours possède un intitulé non nul.',
    xp: 30
  },
  {
    id: 'ddl-47',
    cat: 'ALTER TABLE',
    diff: 'Avancé',
    prompt: 'Ajoutez une colonne date_fin (DATE) à la table projet.',
    hint: 'Utilisez ALTER TABLE projet ADD COLUMN date_fin DATE;',
    solution: 'ALTER TABLE projet ADD COLUMN date_fin DATE;',
    explanation: 'Ajoute la date de fin prévisionnelle sur projet.',
    xp: 30
  },
  {
    id: 'ddl-48',
    cat: 'ALTER TABLE',
    diff: 'Avancé',
    prompt: 'Supprimez la colonne prix_unit de la table ligne_commande.',
    hint: 'Utilisez ALTER TABLE ligne_commande DROP COLUMN prix_unit;',
    solution: 'ALTER TABLE ligne_commande DROP COLUMN prix_unit;',
    explanation: 'Supprime la colonne prix_unit de ligne_commande.',
    xp: 30
  },
  {
    id: 'ddl-49',
    cat: 'ALTER TABLE',
    diff: 'Avancé',
    prompt: 'Ajoutez une colonne commentaire (VARCHAR(100)) à la table inscription.',
    hint: 'Utilisez ALTER TABLE inscription ADD COLUMN commentaire VARCHAR(100);',
    solution: 'ALTER TABLE inscription ADD COLUMN commentaire VARCHAR(100);',
    explanation: 'Ajoute une colonne commentaire sur inscription.',
    xp: 30
  },
  {
    id: 'ddl-50',
    cat: 'ALTER TABLE',
    diff: 'Expert',
    prompt: 'Ajoutez une colonne id_agence (INT) à la table projet et une clé étrangère référençant agence(Ref).',
    hint: 'Ajoutez la colonne id_agence puis FOREIGN KEY (id_agence) REFERENCES agence(Ref).',
    solution: 'ALTER TABLE projet ADD COLUMN id_agence INT, ADD FOREIGN KEY (id_agence) REFERENCES agence(Ref);',
    explanation: 'Relie un projet à une agence via clé étrangère.',
    xp: 40
  },
  {
    id: 'ddl-51',
    cat: 'ALTER TABLE',
    diff: 'Expert',
    prompt: 'Modifiez la colonne note dans inscription en DECIMAL(10,2) NOT NULL.',
    hint: 'Utilisez ALTER TABLE inscription MODIFY COLUMN note DECIMAL(10,2) NOT NULL;',
    solution: 'ALTER TABLE inscription MODIFY COLUMN note DECIMAL(10,2) NOT NULL;',
    explanation: 'Standardise la note en DECIMAL(10,2) non nul.',
    xp: 35
  },
  {
    id: 'ddl-52',
    cat: 'ALTER TABLE',
    diff: 'Expert',
    prompt: 'Ajoutez une colonne priorite (INT) à la table affectation et modifiez heures en INT NOT NULL.',
    hint: 'Combinez ADD COLUMN et MODIFY COLUMN dans ALTER TABLE affectation.',
    solution: 'ALTER TABLE affectation ADD COLUMN priorite INT, MODIFY COLUMN heures INT NOT NULL;',
    explanation: 'Ajoute la priorité et rend le volume horaire obligatoire.',
    xp: 45
  },
  {
    id: 'ddl-53',
    cat: 'ALTER TABLE',
    diff: 'Expert',
    prompt: 'Ajoutez une contrainte UNIQUE sur titre dans la table livre.',
    hint: 'Utilisez ALTER TABLE livre ADD UNIQUE (titre);',
    solution: 'ALTER TABLE livre ADD UNIQUE (titre);',
    explanation: 'Garantit l’unicité du titre dans la table livre.',
    xp: 35
  },
  {
    id: 'ddl-54',
    cat: 'ALTER TABLE',
    diff: 'Expert',
    prompt: 'Ajoutez une colonne date_livraison (DATE) à la table commande.',
    hint: 'Utilisez ALTER TABLE commande ADD COLUMN date_livraison DATE;',
    solution: 'ALTER TABLE commande ADD COLUMN date_livraison DATE;',
    explanation: 'Ajoute la date de livraison sur commande.',
    xp: 35
  },
  {
    id: 'ddl-55',
    cat: 'ALTER TABLE',
    diff: 'Expert',
    prompt: 'Modifiez la colonne total_cmd dans commande en DECIMAL(10,2) NOT NULL.',
    hint: 'Employez MODIFY COLUMN total_cmd DECIMAL(10,2) NOT NULL.',
    solution: 'ALTER TABLE commande MODIFY COLUMN total_cmd DECIMAL(10,2) NOT NULL;',
    explanation: 'Garantit un montant total non nul et décimal sur commande.',
    xp: 35
  },
  {
    id: 'ddl-56',
    cat: 'ALTER TABLE',
    diff: 'Expert',
    prompt: 'Ajoutez une colonne matricule (VARCHAR(100) UNIQUE) à la table etudiant.',
    hint: 'Ajoutez matricule avec UNIQUE sur etudiant.',
    solution: 'ALTER TABLE etudiant ADD COLUMN matricule VARCHAR(100) UNIQUE;',
    explanation: 'Ajoute un matricule unique à chaque étudiant.',
    xp: 40
  },

  // --- 14 DROP TABLE (Débutant, Intermédiaire, Avancé, Expert) ---
  {
    id: 'ddl-57',
    cat: 'DROP TABLE',
    diff: 'Débutant',
    prompt: 'Supprimez définitivement la table temporaire Temp_Import.',
    hint: 'Utilisez DROP TABLE Temp_Import;',
    solution: 'DROP TABLE Temp_Import;',
    explanation: 'Supprime la table Temp_Import et sa structure.',
    xp: 20
  },
  {
    id: 'ddl-58',
    cat: 'DROP TABLE',
    diff: 'Débutant',
    prompt: 'Supprimez la table Brouillon_Projet si elle existe.',
    hint: 'Utilisez DROP TABLE IF EXISTS Brouillon_Projet;',
    solution: 'DROP TABLE IF EXISTS Brouillon_Projet;',
    explanation: 'Supprime la table sans erreur si elle n’existe pas.',
    xp: 20
  },
  {
    id: 'ddl-59',
    cat: 'DROP TABLE',
    diff: 'Débutant',
    prompt: 'Supprimez la table Archive_Logs.',
    hint: 'Utilisez DROP TABLE Archive_Logs;',
    solution: 'DROP TABLE Archive_Logs;',
    explanation: 'Supprime la table Archive_Logs.',
    xp: 20
  },
  {
    id: 'ddl-60',
    cat: 'DROP TABLE',
    diff: 'Intermédiaire',
    prompt: 'Supprimez la table Essai_Table en évitant toute erreur d’absence.',
    hint: 'Employez DROP TABLE IF EXISTS Essai_Table;',
    solution: 'DROP TABLE IF EXISTS Essai_Table;',
    explanation: 'Supprime conditionnellement la table Essai_Table.',
    xp: 25
  },
  {
    id: 'ddl-61',
    cat: 'DROP TABLE',
    diff: 'Intermédiaire',
    prompt: 'Supprimez la table Ancien_Tarif.',
    hint: 'Utilisez DROP TABLE Ancien_Tarif;',
    solution: 'DROP TABLE Ancien_Tarif;',
    explanation: 'Supprime la table Ancien_Tarif.',
    xp: 25
  },
  {
    id: 'ddl-62',
    cat: 'DROP TABLE',
    diff: 'Intermédiaire',
    prompt: 'Supprimez la table Staging_Clients si elle existe.',
    hint: 'Utilisez DROP TABLE IF EXISTS Staging_Clients;',
    solution: 'DROP TABLE IF EXISTS Staging_Clients;',
    explanation: 'Nettoie la table de staging Staging_Clients.',
    xp: 25
  },
  {
    id: 'ddl-63',
    cat: 'DROP TABLE',
    diff: 'Intermédiaire',
    prompt: 'Supprimez la table Test_Connexion.',
    hint: 'Utilisez DROP TABLE Test_Connexion;',
    solution: 'DROP TABLE Test_Connexion;',
    explanation: 'Supprime la table Test_Connexion.',
    xp: 25
  },
  {
    id: 'ddl-64',
    cat: 'DROP TABLE',
    diff: 'Avancé',
    prompt: 'Supprimez d’abord la table dépendante ligne_commande avant de supprimer commande.',
    hint: 'Commencez par DROP TABLE ligne_commande; pour respecter les clés étrangères.',
    solution: 'DROP TABLE ligne_commande;',
    explanation: 'Supprimer la table enfant avant la table parente évite les conflits de clé étrangère.',
    xp: 35
  },
  {
    id: 'ddl-65',
    cat: 'DROP TABLE',
    diff: 'Avancé',
    prompt: 'Supprimez la table d’association affectation.',
    hint: 'Utilisez DROP TABLE affectation;',
    solution: 'DROP TABLE affectation;',
    explanation: 'Supprime la table d’association affectation.',
    xp: 30
  },
  {
    id: 'ddl-66',
    cat: 'DROP TABLE',
    diff: 'Avancé',
    prompt: 'Supprimez la table inscription si elle existe.',
    hint: 'Utilisez DROP TABLE IF EXISTS inscription;',
    solution: 'DROP TABLE IF EXISTS inscription;',
    explanation: 'Supprime conditionnellement la table inscription.',
    xp: 30
  },
  {
    id: 'ddl-67',
    cat: 'DROP TABLE',
    diff: 'Avancé',
    prompt: 'Supprimez la table emprunt.',
    hint: 'Utilisez DROP TABLE emprunt;',
    solution: 'DROP TABLE emprunt;',
    explanation: 'Supprime la table emprunt.',
    xp: 30
  },
  {
    id: 'ddl-68',
    cat: 'DROP TABLE',
    diff: 'Expert',
    prompt: 'Supprimez les tables liées aux commandes dans l’ordre d’intégrité référentielle (ligne_commande puis commande).',
    hint: 'Écrivez DROP TABLE ligne_commande; suivi de DROP TABLE commande;',
    solution: 'DROP TABLE ligne_commande;\nDROP TABLE commande;',
    explanation: 'Supprime d’abord la table enfant ligne_commande puis la table commande.',
    xp: 45
  },
  {
    id: 'ddl-69',
    cat: 'DROP TABLE',
    diff: 'Expert',
    prompt: 'Supprimez affectation puis projet pour respecter les dépendances de clés étrangères.',
    hint: 'Supprimez affectation avant projet.',
    solution: 'DROP TABLE affectation;\nDROP TABLE projet;',
    explanation: 'Respecte l’ordre des dépendances avant de supprimer projet.',
    xp: 45
  },
  {
    id: 'ddl-70',
    cat: 'DROP TABLE',
    diff: 'Expert',
    prompt: 'Supprimez inscription puis cours et etudiant si présents.',
    hint: 'Utilisez DROP TABLE IF EXISTS sur inscription, cours et etudiant.',
    solution: 'DROP TABLE IF EXISTS inscription;\nDROP TABLE IF EXISTS cours;\nDROP TABLE IF EXISTS etudiant;',
    explanation: 'Supprime proprement les tables du module pédagogique dans le bon ordre.',
    xp: 45
  },

  // --- 10 INSERT ---
  {
    id: 'ddl-71',
    cat: 'INSERT',
    diff: 'Débutant',
    prompt: 'Enregistrez un nouvel achat d’un montant de 85 pour Simon à la date du 10 décembre 2012, avec l’identifiant 6.',
    hint: 'Ajoutez une ligne dans achat avec les valeurs 6, Simon, 85 et 2012-12-10.',
    solution: "INSERT INTO achat (id, client, tarif, date) VALUES (6, 'Simon', 85, '2012-12-10');",
    explanation: 'Ajoute un enregistrement complet dans la table achat.',
    xp: 25
  },
  {
    id: 'ddl-72',
    cat: 'INSERT',
    diff: 'Débutant',
    prompt: 'Insérez un nouvel achat de 45 pour Marie à la date du 15 décembre 2012, avec l’identifiant 7.',
    hint: 'Utilisez INSERT INTO achat (id, client, tarif, date) VALUES (...).',
    solution: "INSERT INTO achat (id, client, tarif, date) VALUES (7, 'Marie', 45, '2012-12-15');",
    explanation: 'Insère une nouvelle ligne dans achat.',
    xp: 20
  },
  {
    id: 'ddl-73',
    cat: 'INSERT',
    diff: 'Débutant',
    prompt: 'Ajoutez un nouvel employé nommé Durand, prénom Léa, âge 29, salaire 2900, ville Lyon, référence A01.',
    hint: 'Insérez les valeurs dans la table employer.',
    solution: "INSERT INTO employer (Nom, Prenom, Age, Salaire, Ville, Ref) VALUES ('Durand', 'Léa', 29, 2900, 'Lyon', 'A01');",
    explanation: 'Ajoute un nouvel employé dans employer.',
    xp: 25
  },
  {
    id: 'ddl-74',
    cat: 'INSERT',
    diff: 'Débutant',
    prompt: 'Ajoutez un produit nommé Clavier mécanique, catégorie Accessoires, prix 89, stock 15.',
    hint: 'Utilisez INSERT INTO produit (nom_prod, categorie, prix, stock) VALUES (...).',
    solution: "INSERT INTO produit (nom_prod, categorie, prix, stock) VALUES ('Clavier mécanique', 'Accessoires', 89, 15);",
    explanation: 'Insère un nouveau produit dans la table produit.',
    xp: 20
  },
  {
    id: 'ddl-75',
    cat: 'INSERT',
    diff: 'Intermédiaire',
    prompt: 'Ajoutez un nouvel auteur nommé Zola, prénom Émile, pays France.',
    hint: 'Insérez nom_auteur, prenom_auteur et pays_auteur dans auteur.',
    solution: "INSERT INTO auteur (nom_auteur, prenom_auteur, pays_auteur) VALUES ('Zola', 'Émile', 'France');",
    explanation: 'Ajoute un auteur dans la table auteur.',
    xp: 25
  },
  {
    id: 'ddl-76',
    cat: 'INSERT',
    diff: 'Intermédiaire',
    prompt: 'Insérez un nouveau livre intitulé Germinal, paru en 1885, genre Roman, pour l’auteur 1.',
    hint: 'Renseignez titre, annee, genre et id_auteur dans livre.',
    solution: "INSERT INTO livre (titre, annee, genre, id_auteur) VALUES ('Germinal', 1885, 'Roman', 1);",
    explanation: 'Ajoute un ouvrage rattaché à l’auteur d’identifiant 1.',
    xp: 30
  },
  {
    id: 'ddl-77',
    cat: 'INSERT',
    diff: 'Intermédiaire',
    prompt: 'Ajoutez une commande pour le client Lucas à la date 2026-05-10, statut En cours, montant total 140.',
    hint: 'Insérez client, date_cmd, statut_cmd et total_cmd dans commande.',
    solution: "INSERT INTO commande (client, date_cmd, statut_cmd, total_cmd) VALUES ('Lucas', '2026-05-10', 'En cours', 140);",
    explanation: 'Crée une nouvelle commande dans la table commande.',
    xp: 25
  },
  {
    id: 'ddl-78',
    cat: 'INSERT',
    diff: 'Avancé',
    prompt: 'Ajoutez un nouvel étudiant nommé Martin, prénom Chloé, promotion BTS SIO 2, moyenne 15.5.',
    hint: 'Insérez les colonnes nom_etud, prenom_etud, promo et moyenne dans etudiant.',
    solution: "INSERT INTO etudiant (nom_etud, prenom_etud, promo, moyenne) VALUES ('Martin', 'Chloé', 'BTS SIO 2', 15.5);",
    explanation: 'Enregistre un étudiant supplémentaire dans etudiant.',
    xp: 30
  },
  {
    id: 'ddl-79',
    cat: 'INSERT',
    diff: 'Avancé',
    prompt: 'Insérez deux achats en une seule instruction INSERT dans la table achat.',
    hint: 'Séparez plusieurs tuples VALUES par une virgule.',
    solution: "INSERT INTO achat (client, tarif, date) VALUES ('Paul', 30, '2026-01-12'), ('Julie', 65, '2026-01-18');",
    explanation: 'Insère plusieurs lignes en une requête multi-VALEURS.',
    xp: 35
  },
  {
    id: 'ddl-80',
    cat: 'INSERT',
    diff: 'Expert',
    prompt: 'Ajoutez une inscription reliant l’étudiant 1 au cours 1 avec la note 17.',
    hint: 'Insérez id_etud, id_cours et note dans inscription.',
    solution: 'INSERT INTO inscription (id_etud, id_cours, note) VALUES (1, 1, 17);',
    explanation: 'Crée une inscription liant étudiant et cours avec sa note.',
    xp: 35
  },

  // --- 10 UPDATE ---
  {
    id: 'ddl-81',
    cat: 'UPDATE',
    diff: 'Débutant',
    prompt: 'Revalorisez de 100 le salaire de l’employé identifié par 3.',
    hint: 'Modifiez Salaire en lui ajoutant 100 uniquement pour l’employé d’identifiant 3.',
    solution: 'UPDATE employer SET Salaire = Salaire + 100 WHERE Id = 3;',
    explanation: 'Met à jour le salaire de la ligne ciblée sans toucher aux autres employés.',
    xp: 25
  },
  {
    id: 'ddl-82',
    cat: 'UPDATE',
    diff: 'Débutant',
    prompt: 'Mettez à jour la ville de l’employé d’identifiant 1 pour qu’elle devienne Marseille.',
    hint: 'Utilisez UPDATE employer SET Ville = ... WHERE Id = 1;',
    solution: "UPDATE employer SET Ville = 'Marseille' WHERE Id = 1;",
    explanation: 'Modifie la ville de l’employé d’identifiant 1.',
    xp: 20
  },
  {
    id: 'ddl-83',
    cat: 'UPDATE',
    diff: 'Débutant',
    prompt: 'Passez le stock à 20 pour le produit d’identifiant 1.',
    hint: 'Utilisez UPDATE produit SET stock = 20 WHERE id_prod = 1;',
    solution: 'UPDATE produit SET stock = 20 WHERE id_prod = 1;',
    explanation: 'Met à jour le stock du produit concerné.',
    xp: 20
  },
  {
    id: 'ddl-84',
    cat: 'UPDATE',
    diff: 'Intermédiaire',
    prompt: 'Marquez l’emprunt d’identifiant 2 comme rendu (rendu = 1).',
    hint: 'Filtrez emprunt sur id_emp = 2.',
    solution: 'UPDATE emprunt SET rendu = 1 WHERE id_emp = 2;',
    explanation: 'Actualise l’état de restitution de l’emprunt 2.',
    xp: 25
  },
  {
    id: 'ddl-85',
    cat: 'UPDATE',
    diff: 'Intermédiaire',
    prompt: 'Passez le statut de la commande d’identifiant 1 à Livré.',
    hint: 'Utilisez UPDATE commande SET statut_cmd = ... WHERE id_cmd = 1;',
    solution: "UPDATE commande SET statut_cmd = 'Livré' WHERE id_cmd = 1;",
    explanation: 'Met à jour le statut de la commande 1.',
    xp: 25
  },
  {
    id: 'ddl-86',
    cat: 'UPDATE',
    diff: 'Intermédiaire',
    prompt: 'Augmentez de 10 % le budget des départements dont le budget est inférieur à 80000.',
    hint: 'Multipliez budget par 1.10 avec un filtre WHERE budget < 80000.',
    solution: 'UPDATE departement SET budget = budget * 1.10 WHERE budget < 80000;',
    explanation: 'Revalorise les budgets sous le seuil de 80000.',
    xp: 30
  },
  {
    id: 'ddl-87',
    cat: 'UPDATE',
    diff: 'Avancé',
    prompt: 'Ajoutez 1 point de moyenne aux étudiants de la promotion BTS SIO 2.',
    hint: 'Utilisez UPDATE etudiant SET moyenne = moyenne + 1 WHERE promo = ...;',
    solution: "UPDATE etudiant SET moyenne = moyenne + 1 WHERE promo = 'BTS SIO 2';",
    explanation: 'Met à jour la moyenne des étudiants de la promotion indiquée.',
    xp: 30
  },
  {
    id: 'ddl-88',
    cat: 'UPDATE',
    diff: 'Avancé',
    prompt: 'Appliquez une baisse de 5 sur le tarif des achats de Marie.',
    hint: 'Utilisez UPDATE achat SET tarif = tarif - 5 WHERE client = ...;',
    solution: "UPDATE achat SET tarif = tarif - 5 WHERE client = 'Marie';",
    explanation: 'Ajuste le tarif des achats associés à Marie.',
    xp: 30
  },
  {
    id: 'ddl-89',
    cat: 'UPDATE',
    diff: 'Expert',
    prompt: 'Passez le statut des projets en cours dont le budget est supérieur à 30000 à Validé.',
    hint: 'Combinez deux conditions dans WHERE sur statut et budget_proj.',
    solution: "UPDATE projet SET statut = 'Validé' WHERE statut = 'En cours' AND budget_proj > 30000;",
    explanation: 'Met à jour le statut selon un double critère.',
    xp: 40
  },
  {
    id: 'ddl-90',
    cat: 'UPDATE',
    diff: 'Expert',
    prompt: 'Ajoutez 10 heures à toutes les affectations du projet 1.',
    hint: 'Utilisez UPDATE affectation SET heures = heures + 10 WHERE id_projet = 1;',
    solution: 'UPDATE affectation SET heures = heures + 10 WHERE id_projet = 1;',
    explanation: 'Incrémente le volume horaire des affectations du projet 1.',
    xp: 35
  },

  // --- 10 DELETE ---
  {
    id: 'ddl-91',
    cat: 'DELETE',
    diff: 'Débutant',
    prompt: 'Retirez de la table achat les enregistrements dont le tarif est strictement inférieur à 25.',
    hint: 'Supprimez les lignes de achat vérifiant tarif < 25.',
    solution: 'DELETE FROM achat WHERE tarif < 25;',
    explanation: 'Supprime uniquement les achats de moins de 25.',
    xp: 25
  },
  {
    id: 'ddl-92',
    cat: 'DELETE',
    diff: 'Débutant',
    prompt: 'Supprimez de la table produit les articles dont le stock est égal à 0.',
    hint: 'Utilisez DELETE FROM produit WHERE stock = 0;',
    solution: 'DELETE FROM produit WHERE stock = 0;',
    explanation: 'Retire les produits en rupture totale de stock.',
    xp: 20
  },
  {
    id: 'ddl-93',
    cat: 'DELETE',
    diff: 'Débutant',
    prompt: 'Supprimez de la table emprunt les emprunts déjà rendus (rendu = 1).',
    hint: 'Employez DELETE FROM emprunt WHERE rendu = 1;',
    solution: 'DELETE FROM emprunt WHERE rendu = 1;',
    explanation: 'Supprime les emprunts clôturés.',
    xp: 25
  },
  {
    id: 'ddl-94',
    cat: 'DELETE',
    diff: 'Intermédiaire',
    prompt: 'Supprimez de la table livre les ouvrages publiés avant 1850.',
    hint: 'Utilisez DELETE FROM livre WHERE annee < 1850;',
    solution: 'DELETE FROM livre WHERE annee < 1850;',
    explanation: 'Supprime les livres antérieurs à 1850.',
    xp: 25
  },
  {
    id: 'ddl-95',
    cat: 'DELETE',
    diff: 'Intermédiaire',
    prompt: 'Supprimez de la table etudiant les étudiants ayant une moyenne strictement inférieure à 10.',
    hint: 'Utilisez DELETE FROM etudiant WHERE moyenne < 10;',
    solution: 'DELETE FROM etudiant WHERE moyenne < 10;',
    explanation: 'Filtre et supprime les lignes selon le seuil de moyenne.',
    xp: 25
  },
  {
    id: 'ddl-96',
    cat: 'DELETE',
    diff: 'Intermédiaire',
    prompt: 'Supprimez de la table inscription les lignes dont la note est strictement inférieure à 8.',
    hint: 'Employez DELETE FROM inscription WHERE note < 8;',
    solution: 'DELETE FROM inscription WHERE note < 8;',
    explanation: 'Supprime les inscriptions sous le seuil de 8.',
    xp: 25
  },
  {
    id: 'ddl-97',
    cat: 'DELETE',
    diff: 'Avancé',
    prompt: 'Supprimez de la table commande les commandes annulées dont le montant total est inférieur à 50.',
    hint: 'Combinez statut_cmd et total_cmd dans WHERE.',
    solution: "DELETE FROM commande WHERE statut_cmd = 'Annulé' AND total_cmd < 50;",
    explanation: 'Supprime les commandes annulées de faible montant.',
    xp: 35
  },
  {
    id: 'ddl-98',
    cat: 'DELETE',
    diff: 'Avancé',
    prompt: 'Supprimez de la table achat les transactions effectuées avant le 1er janvier 2012.',
    hint: "Utilisez DELETE FROM achat WHERE date < '2012-01-01';",
    solution: "DELETE FROM achat WHERE date < '2012-01-01';",
    explanation: 'Supprime les achats antérieurs à la date indiquée.',
    xp: 30
  },
  {
    id: 'ddl-99',
    cat: 'DELETE',
    diff: 'Expert',
    prompt: 'Supprimez de la table affectation les affectations strictement inférieures à 20 heures.',
    hint: 'Utilisez DELETE FROM affectation WHERE heures < 20;',
    solution: 'DELETE FROM affectation WHERE heures < 20;',
    explanation: 'Supprime les affectations de faible volume horaire.',
    xp: 35
  },
  {
    id: 'ddl-100',
    cat: 'DELETE',
    diff: 'Expert',
    prompt: 'Supprimez de la table utilisateur les comptes dont l’âge est inférieur à 18 ans.',
    hint: 'Utilisez DELETE FROM utilisateur WHERE Age < 18;',
    solution: 'DELETE FROM utilisateur WHERE Age < 18;',
    explanation: 'Supprime les utilisateurs ne répondant pas au critère d’âge.',
    xp: 35
  }
];

export const MODEL_SCENARIOS = [
  {
    id: 'sc-biblio',
    title: 'Bibliothèque municipale',
    theme: 'MCD → MLD → SQL',
    brief: 'Un lecteur emprunte des ouvrages ; chaque ouvrage est rédigé par un auteur.',
    mcd: {
      entities: [
        { name: 'AUTEUR', attrs: ['id_auteur (PK)', 'nom', 'nationalite'] },
        { name: 'LIVRE', attrs: ['id_livre (PK)', 'titre', 'annee', '#id_auteur'] }
      ],
      relation: { name: 'ÉCRIRE', card1: '1,1', card2: '0,n' }
    },
    step1Questions: [
      {
        q: 'Dans quelle relation logique place-t-on la référence vers l’auteur ?',
        options: ['Dans LIVRE', 'Dans AUTEUR', 'Dans une table séparée'],
        answer: 0
      },
      {
        q: 'Quelle cardinalité maximale traduit « un ouvrage n’a qu’un seul auteur » ?',
        options: ['1,n', '1,1', '0,n'],
        answer: 1
      }
    ],
    mldHint: 'AUTEUR(id_auteur, nom, nationalite) — LIVRE(id_livre, titre, annee, #id_auteur)',
    sqlStarter: 'CREATE TABLE Auteur (\n  id_auteur INT PRIMARY KEY,\n  nom VARCHAR(100) NOT NULL\n);\n\nCREATE TABLE Livre (\n  id_livre INT PRIMARY KEY,\n  titre VARCHAR(100) NOT NULL,\n  id_auteur INT,\n  FOREIGN KEY (id_auteur) REFERENCES Auteur(id_auteur)\n);'
  },
  {
    id: 'sc-boutique',
    title: 'Commandes & Produits',
    theme: 'MCD → MLD → SQL',
    brief: 'Un client passe des commandes ; chaque commande est rattachée à un client.',
    mcd: {
      entities: [
        { name: 'CLIENT', attrs: ['id_client (PK)', 'nom', 'email'] },
        { name: 'COMMANDE', attrs: ['id_cmd (PK)', 'date_cmd', '#id_client'] }
      ],
      relation: { name: 'PASSER', card1: '0,n', card2: '1,1' }
    },
    step1Questions: [
      {
        q: 'Quel attribut fait le lien vers CLIENT depuis COMMANDE ?',
        options: ['id_client', 'id_cmd', 'email'],
        answer: 0
      }
    ],
    mldHint: 'CLIENT(id_client, nom, email) — COMMANDE(id_cmd, date_cmd, #id_client)',
    sqlStarter: 'CREATE TABLE Client (\n  id_client INT PRIMARY KEY,\n  nom VARCHAR(100) NOT NULL\n);\n\nCREATE TABLE Commande (\n  id_cmd INT PRIMARY KEY,\n  date_cmd DATE,\n  id_client INT REFERENCES Client(id_client)\n);'
  }
];

export const BADGES = [
  { id: 'mcd_pro', name: 'Analyste MCD', desc: 'Étape 1 de modélisation validée' },
  { id: 'mld_architect', name: 'Architecte MLD', desc: 'Schéma relationnel rédigé' },
  { id: 'ddl_builder', name: 'Bâtisseur DDL', desc: 'Script CREATE TABLE validé' }
];

export const COURSE_LESSONS = [
  {
    domain: 'SQL',
    domainLabel: 'SQL',
    level: 'Débutant',
    title: 'Projection & filtrage de lignes',
    summary: 'Choisir les colonnes utiles et restreindre les lignes selon des critères.',
    points: [
      'La projection sélectionne des colonnes ciblées ou l’ensemble des colonnes.',
      'Le filtrage évalue une condition par ligne et traite les valeurs absentes (NULL) à part.'
    ],
    codeExample: 'SELECT Nom, Ville FROM employer WHERE Age >= 40;'
  },
  {
    domain: 'SQL',
    domainLabel: 'SQL',
    level: 'Intermédiaire',
    title: 'Regroupements, agrégats & jointures',
    summary: 'Synthétiser des groupes de lignes et croiser des tables reliées.',
    points: [
      'Les fonctions d’agrégation résument un ensemble de valeurs (effectif, somme, moyenne, min, max).',
      'Les jointures associent des lignes de tables différentes à partir de leurs clés de liaison.'
    ],
    codeExample: 'SELECT client, SUM(tarif) FROM achat GROUP BY client;'
  },
  {
    domain: 'CPP',
    domainLabel: 'C++ POO',
    level: 'Débutant',
    title: 'Classes, encapsulation & const-correctness',
    summary: 'Protéger l’état interne d’un objet et exposer une API claire.',
    points: [
      'Les membres privés encapsulent les données ; les membres publics définissent l’interface.',
      'Marquer une méthode comme constante garantit qu’elle ne modifie pas l’objet.'
    ],
    codeExample: 'class Compte {\nprivate:\n  double solde;\npublic:\n  explicit Compte(double s) : solde(s) {}\n  double getSolde() const { return solde; }\n};'
  },
  {
    domain: 'MICROPYTHON',
    domainLabel: 'MicroPython',
    level: 'Débutant',
    title: 'Entrées/sorties matérielles & temporisations',
    summary: 'Piloter des broches numériques et gérer des pauses sur microcontrôleur.',
    points: [
      'La configuration de broche précise le sens (entrée ou sortie).',
      'Les temporisations cadencent les changements d’état sans bloquer la logique.'
    ],
    codeExample: 'from machine import Pin\nimport time\nled = Pin(2, Pin.OUT)\nled.value(1)\ntime.sleep_ms(200)'
  },
  {
    domain: 'PYTHON',
    domainLabel: 'Python',
    level: 'Débutant',
    title: 'Fonctions, collections & compréhensions',
    summary: 'Découper un traitement en fonctions réutilisables et transformer des listes.',
    points: [
      'Une fonction claire isole une responsabilité précise et renvoie un résultat.',
      'Les compréhensions construisent une liste filtrée ou transformée de façon concise.'
    ],
    codeExample: 'def pairs(nums):\n    return [n for n in nums if n % 2 == 0]'
  },
  {
    domain: 'WEB',
    domainLabel: 'HTML / CSS / JS',
    level: 'Débutant',
    title: 'Sélection DOM, événements & requêtes HTTP',
    summary: 'Réagir aux actions utilisateur et échanger des données avec un service.',
    points: [
      'La sélection d’éléments et l’écoute d’événements rendent l’interface interactive.',
      'Les appels asynchrones récupèrent ou envoient des données sans figer la page.'
    ],
    codeExample: 'btn.addEventListener("click", () => {\n  box.classList.toggle("open");\n});'
  },
  {
    domain: 'PHPAJAX',
    domainLabel: 'PHP / AJAX',
    level: 'Intermédiaire',
    title: 'Réponses JSON côté serveur & requêtes asynchrones',
    summary: 'Exposer des données structurées depuis PHP vers le navigateur.',
    points: [
      'Préciser le type de contenu JSON aide le client à interpréter la réponse.',
      'Séparer le traitement serveur et l’affichage client facilite la maintenance.'
    ],
    codeExample: '<?php\nheader("Content-Type: application/json");\necho json_encode(["ok" => true]);'
  },
  {
    domain: 'FLASK',
    domainLabel: 'Flask / Jinja2',
    level: 'Intermédiaire',
    title: 'Routes HTTP, JSON & rendu de gabarits',
    summary: 'Associer des chemins d’URL à des fonctions de traitement côté serveur.',
    points: [
      'Chaque route relie une URL (et des méthodes HTTP) à une fonction Python.',
      'Les réponses peuvent être renvoyées au format JSON ou via un gabarit HTML.'
    ],
    codeExample: '@app.route("/api/ping")\ndef ping():\n    return jsonify({"status": "ok"})'
  }
];

export const CODE_DOMAINS = {
  CPP: { label: 'C++ POO', desc: 'Classes, encapsulation, const-correctness et conteneurs STL.' },
  MICROPYTHON: { label: 'MicroPython', desc: 'Entrées/sorties Pin, PWM, capteurs et boucles embarquées.' },
  PYTHON: { label: 'Python', desc: 'Fonctions, structures de données et traitement de listes/dicts.' },
  WEB: { label: 'HTML / CSS / JS', desc: 'Mise en page responsive, manipulation du DOM et requêtes fetch.' },
  PHPAJAX: { label: 'PHP / AJAX', desc: 'API PHP renvoyant du JSON et consommation côté client.' },
  FLASK: { label: 'Flask / Jinja2', desc: 'Routes Flask, lecture JSON et rendu de templates Jinja2.' }
};

export const CODE_TEMPLATES = [
  {
    id: 'cpp-1',
    domain: 'CPP',
    diff: 'Débutant',
    prompt: 'Concevez une classe Rectangle protégeant sa largeur et sa hauteur, et exposant une méthode constante calculant son aire.',
    hint: 'Déclarez largeur et hauteur en privé, et exposez un accesseur d’aire marqué const.',
    requiredTokens: ['CLASS', 'RECTANGLE', 'PRIVATE:', 'PUBLIC:', 'CONST'],
    solution: 'class Rectangle {\nprivate:\n  double largeur;\n  double hauteur;\npublic:\n  Rectangle(double l, double h) : largeur(l), hauteur(h) {}\n  double aire() const { return largeur * hauteur; }\n};',
    memo: 'class NomClasse {\nprivate:\n  int val;\npublic:\n  int getVal() const { return val; }\n};',
    explanation: 'Une méthode const garantit qu’elle ne modifie pas l’état de l’objet.',
    xp: 25
  },
  {
    id: 'mpy-1',
    domain: 'MICROPYTHON',
    diff: 'Débutant',
    prompt: 'Configurez la broche numérique 2 en sortie et passez son état logique à 1.',
    hint: 'Importez Pin depuis machine, configurez Pin.OUT sur la broche 2, puis activez la sortie.',
    requiredTokens: ['PIN', 'PIN.OUT', '.VALUE(1)'],
    solution: 'from machine import Pin\nimport time\n\nled = Pin(2, Pin.OUT)\nled.value(1)\ntime.sleep_ms(500)',
    memo: 'from machine import Pin\np = Pin(2, Pin.OUT)\np.value(1)',
    explanation: 'Pin(2, Pin.OUT) prépare la broche GPIO 2 en sortie numérique.',
    xp: 25
  },
  {
    id: 'py-1',
    domain: 'PYTHON',
    diff: 'Débutant',
    prompt: 'Écrivez une fonction nommée moyenne qui prend une collection de notes et renvoie leur moyenne arithmétique.',
    hint: 'Définissez la fonction moyenne, calculez la somme des éléments et divisez par leur nombre.',
    requiredTokens: ['DEF MOYENNE', 'RETURN', 'SUM(', 'LEN('],
    solution: 'def moyenne(notes):\n    if not notes:\n        return 0\n    return sum(notes) / len(notes)',
    memo: 'def moyenne(notes):\n    return sum(notes) / len(notes)',
    explanation: 'La somme divisée par la taille de la collection calcule la moyenne.',
    xp: 20
  },
  {
    id: 'web-1',
    domain: 'WEB',
    diff: 'Débutant',
    prompt: 'Ciblez un élément interactif dans le document et attachez-lui un gestionnaire d’événement au clic.',
    hint: 'Sélectionnez l’élément avec querySelector puis écoutez l’événement click.',
    requiredTokens: ['DOCUMENT.QUERYSELECTOR', 'ADDEVENTLISTENER'],
    solution: 'const btn = document.querySelector("#actionBtn");\nbtn.addEventListener("click", () => {\n  console.log("Cliqué !");\n});',
    memo: 'const el = document.querySelector(".card");\nel.addEventListener("click", handler);',
    explanation: 'querySelector cible un élément du DOM et addEventListener réagit aux événements.',
    xp: 20
  },
  {
    id: 'php-1',
    domain: 'PHPAJAX',
    diff: 'Intermédiaire',
    prompt: 'Écrivez un script PHP qui indique un format de réponse JSON puis sérialise un tableau en JSON.',
    hint: 'Ouvrez une balise PHP, envoyez l’en-tête Content-Type JSON et encodez le tableau.',
    requiredTokens: ['<?PHP', 'HEADER(', 'JSON_ENCODE('],
    solution: '<?php\nheader("Content-Type: application/json; charset=utf-8");\necho json_encode(["status" => "ok"]);',
    memo: '<?php\nheader("Content-Type: application/json");\necho json_encode($data);',
    explanation: 'Définir Content-Type: application/json informe le client que la réponse est du JSON.',
    xp: 25
  },
  {
    id: 'flask-1',
    domain: 'FLASK',
    diff: 'Intermédiaire',
    prompt: 'Déclarez une route Flask sur /api/items qui renvoie une structure JSON.',
    hint: 'Décorez une fonction avec la route /api/items et retournez une réponse JSON.',
    requiredTokens: ['@APP.ROUTE', 'DEF ', 'JSONIFY('],
    solution: '@app.route("/api/items", methods=["GET"])\ndef get_items():\n    return jsonify({"items": []})',
    memo: '@app.route("/api/status")\ndef status():\n    return jsonify({"ok": True})',
    explanation: 'jsonify sérialise un objet Python en réponse JSON Flask.',
    xp: 25
  }
];

export function getAllSqlTemplates() {
  return [...SQL_TEMPLATES, ...EXTRA_KIT_SQL_TEMPLATES, ...MASSIVE_SQL_TEMPLATES];
}

export function getAllDdlTemplates() {
  return [...DDL_EXERCISES];
}

export function extractReferencedTables(sql) {
  const found = new Set();
  const re = /\b(?:FROM|JOIN)\s+([a-zA-Z_][a-zA-Z0-9_]*)/gi;
  let match;
  while ((match = re.exec(String(sql || ''))) !== null) {
    found.add(match[1].toLowerCase());
  }
  return [...found];
}

export function extractDdlTargetTables(sql) {
  const found = new Set();
  const str = String(sql || '');

  const dmlOrAlterRe = /\b(?:INSERT\s+INTO|UPDATE|DELETE\s+FROM|ALTER\s+TABLE)\s+([a-zA-Z_][a-zA-Z0-9_]*)/gi;
  let match;
  while ((match = dmlOrAlterRe.exec(str)) !== null) {
    found.add(match[1].toLowerCase());
  }

  const refRe = /\bREFERENCES\s+([a-zA-Z_][a-zA-Z0-9_]*)/gi;
  while ((match = refRe.exec(str)) !== null) {
    found.add(match[1].toLowerCase());
  }

  return [...found];
}

export function isSqlCompatibleWithKit(sql, activeDbRows) {
  const activeTables = new Set(Object.keys(activeDbRows || {}).map((t) => t.toLowerCase()));
  const refs = extractReferencedTables(sql);
  if (!refs.length) return false;
  return refs.every((tbl) => activeTables.has(tbl));
}

export function isDdlCompatibleWithKit(ddlItemOrSql, activeDbRows) {
  const sql = typeof ddlItemOrSql === 'string' ? ddlItemOrSql : ddlItemOrSql?.solution || '';
  const isPureCreationOrDrop = /^\s*(?:CREATE\s+TABLE|DROP\s+TABLE)/i.test(sql) && !/\bREFERENCES\b/i.test(sql);
  if (isPureCreationOrDrop) return true;

  const activeTables = new Set(Object.keys(activeDbRows || {}).map((t) => t.toLowerCase()));
  const targets = extractDdlTargetTables(sql);
  if (!targets.length) return true;
  return targets.every((tbl) => activeTables.has(tbl));
}

export function buildKitDbRows(kitKey, baseDefaultRows) {
  const full = { ...(baseDefaultRows || cloneDefaultDbRows()) };
  Object.entries(EXTENDED_BASE_TABLES).forEach(([tName, rows]) => {
    full[tName] = rows.map((r) => ({ ...r }));
  });
  const safeKey = SCHEMA_KITS[kitKey] ? kitKey : 'complet';
  const kit = SCHEMA_KITS[safeKey];
  if (!kit || !Array.isArray(kit.tables) || kit.tables.length === 0) {
    return full;
  }
  const subset = {};
  kit.tables.forEach((tName) => {
    if (full[tName]) subset[tName] = full[tName].map((r) => ({ ...r }));
  });
  return Object.keys(subset).length ? subset : full;
}
