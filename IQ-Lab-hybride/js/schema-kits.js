import { cloneDefaultDbRows } from './sql-engine.js';

export const EXTENDED_BASE_TABLES = {
  departement: [
    { id_dept: 1, nom_dept: 'Informatique', budget: 140000, responsable: 'Gauthier' },
    { id_dept: 2, nom_dept: 'Commerce', budget: 95000, responsable: 'Dupont' },
    { id_dept: 3, nom_dept: 'Ressources Humaines', budget: 65000, responsable: 'Perez' },
    { id_dept: 4, nom_dept: 'Logistique', budget: 82000, responsable: 'Coquet' }
  ],
  projet: [
    { id_projet: 10, titre: 'Refonte ERP', budget_proj: 55000, statut: 'En cours', id_dept: 1 },
    { id_projet: 11, titre: 'Portail Client', budget_proj: 32000, statut: 'Terminé', id_dept: 1 },
    { id_projet: 12, titre: 'Prospection Nord', budget_proj: 18000, statut: 'En cours', id_dept: 2 },
    { id_projet: 13, titre: 'Onboarding RH', budget_proj: 14000, statut: 'Planifié', id_dept: 3 }
  ],
  affectation: [
    { id_aff: 1, Id_employe: 1, id_projet: 10, heures: 120 },
    { id_aff: 2, Id_employe: 2, id_projet: 12, heures: 85 },
    { id_aff: 3, Id_employe: 3, id_projet: 11, heures: 95 },
    { id_aff: 4, Id_employe: 4, id_projet: 10, heures: 140 },
    { id_aff: 5, Id_employe: 1, id_projet: 11, heures: 60 }
  ],
  produit: [
    { id_prod: 1, nom_prod: 'Clavier Mécanique', categorie: 'Hardware', prix: 89.9, stock: 24 },
    { id_prod: 2, nom_prod: 'Écran 27 Pouces', categorie: 'Hardware', prix: 249.0, stock: 11 },
    { id_prod: 3, nom_prod: 'Souris Ergonomique', categorie: 'Accessoires', prix: 45.5, stock: 40 },
    { id_prod: 4, nom_prod: 'Casque Audio USB-C', categorie: 'Audio', prix: 74.0, stock: 15 },
    { id_prod: 5, nom_prod: 'Hub USB-C 7 ports', categorie: 'Accessoires', prix: 39.9, stock: 0 }
  ],
  commande: [
    { id_cmd: 101, client: 'Pierre', date_cmd: '2026-10-02', statut_cmd: 'Livré', total_cmd: 135.4 },
    { id_cmd: 102, client: 'Marie', date_cmd: '2026-10-05', statut_cmd: 'Livré', total_cmd: 249.0 },
    { id_cmd: 103, client: 'Simon', date_cmd: '2026-10-08', statut_cmd: 'En cours', total_cmd: 113.9 },
    { id_cmd: 104, client: 'Pierre', date_cmd: '2026-10-12', statut_cmd: 'Livré', total_cmd: 74.0 }
  ],
  ligne_commande: [
    { id_ligne: 1, id_cmd: 101, id_prod: 1, quantite: 1, prix_unit: 89.9 },
    { id_ligne: 2, id_cmd: 101, id_prod: 3, quantite: 1, prix_unit: 45.5 },
    { id_ligne: 3, id_cmd: 102, id_prod: 2, quantite: 1, prix_unit: 249.0 },
    { id_ligne: 4, id_cmd: 103, id_prod: 4, quantite: 1, prix_unit: 74.0 },
    { id_ligne: 5, id_cmd: 103, id_prod: 5, quantite: 1, prix_unit: 39.9 },
    { id_ligne: 6, id_cmd: 104, id_prod: 4, quantite: 1, prix_unit: 74.0 }
  ],
  auteur: [
    { id_auteur: 1, nom_auteur: 'Hugo', prenom_auteur: 'Victor', pays_auteur: 'France' },
    { id_auteur: 2, nom_auteur: 'Orwell', prenom_auteur: 'George', pays_auteur: 'Royaume-Uni' },
    { id_auteur: 3, nom_auteur: 'Le Guin', prenom_auteur: 'Ursula', pays_auteur: 'États-Unis' }
  ],
  livre: [
    { id_livre: 201, titre: 'Les Misérables', annee: 1862, genre: 'Roman', id_auteur: 1 },
    { id_livre: 202, titre: '1984', annee: 1949, genre: 'Science-Fiction', id_auteur: 2 },
    { id_livre: 203, titre: 'La Main gauche de la nuit', annee: 1969, genre: 'Science-Fiction', id_auteur: 3 },
    { id_livre: 204, titre: 'Notre-Dame de Paris', annee: 1831, genre: 'Roman', id_auteur: 1 }
  ],
  emprunt: [
    { id_emp: 1, id_livre: 202, lecteur: 'Nelly', date_emprunt: '2026-11-01', rendu: 1 },
    { id_emp: 2, id_livre: 201, lecteur: 'Eric', date_emprunt: '2026-11-04', rendu: 0 },
    { id_emp: 3, id_livre: 203, lecteur: 'Alex', date_emprunt: '2026-11-07', rendu: 0 },
    { id_emp: 4, id_livre: 202, lecteur: 'Nelly', date_emprunt: '2026-11-10', rendu: 1 }
  ],
  etudiant: [
    { id_etud: 1, nom_etud: 'Martin', prenom_etud: 'Léa', promo: 'BTS SIO 2', moyenne: 15.4 },
    { id_etud: 2, nom_etud: 'Bernard', prenom_etud: 'Lucas', promo: 'BTS SIO 2', moyenne: 12.8 },
    { id_etud: 3, nom_etud: 'Thomas', prenom_etud: 'Chloé', promo: 'BTS SIO 1', moyenne: 16.7 },
    { id_etud: 4, nom_etud: 'Robert', prenom_etud: 'Noah', promo: 'BTS SIO 1', moyenne: 11.2 }
  ],
  cours: [
    { id_cours: 301, intitule: 'Bases de Données SQL', credits: 4, volume_h: 48 },
    { id_cours: 302, intitule: 'Programmation Orientée Objet', credits: 5, volume_h: 60 },
    { id_cours: 303, intitule: 'Réseaux & Systèmes', credits: 4, volume_h: 42 }
  ],
  inscription: [
    { id_insc: 1, id_etud: 1, id_cours: 301, note: 17.0 },
    { id_insc: 2, id_etud: 1, id_cours: 302, note: 14.5 },
    { id_insc: 3, id_etud: 2, id_cours: 301, note: 13.0 },
    { id_insc: 4, id_etud: 3, id_cours: 301, note: 18.0 },
    { id_insc: 5, id_etud: 4, id_cours: 303, note: 11.5 }
  ]
};

export const TABLE_KEYS_META = {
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

export const SCHEMA_KITS = {
  complet: {
    label: 'Kit Complet (16 tables)',
    desc: 'Toutes les tables : RH, Projets, E-commerce, Bibliothèque et Scolarité.',
    tables: null
  },
  entreprise_rh: {
    label: 'Kit Entreprise & RH (5 tables)',
    desc: 'employer, agence, departement, projet, affectation.',
    tables: ['employer', 'agence', 'departement', 'projet', 'affectation']
  },
  ecommerce: {
    label: 'Kit E-commerce (5 tables)',
    desc: 'utilisateur, achat, produit, commande, ligne_commande.',
    tables: ['utilisateur', 'achat', 'produit', 'commande', 'ligne_commande']
  },
  bibliotheque: {
    label: 'Kit Bibliothèque (3 tables)',
    desc: 'auteur, livre, emprunt.',
    tables: ['auteur', 'livre', 'emprunt']
  },
  scolarite: {
    label: 'Kit Scolarité (3 tables)',
    desc: 'etudiant, cours, inscription.',
    tables: ['etudiant', 'cours', 'inscription']
  }
};

export function buildFullDbRows() {
  const base = cloneDefaultDbRows();
  const merged = { ...base };
  Object.entries(EXTENDED_BASE_TABLES).forEach(([tName, rows]) => {
    merged[tName] = rows.map((r) => ({ ...r }));
  });
  return merged;
}

export function getDbRowsForKit(kitKey = 'complet') {
  const full = buildFullDbRows();
  const kit = SCHEMA_KITS[kitKey] || SCHEMA_KITS.complet;
  if (!Array.isArray(kit.tables) || kit.tables.length === 0) {
    return full;
  }
  const subset = {};
  kit.tables.forEach((tName) => {
    if (full[tName]) subset[tName] = full[tName].map((r) => ({ ...r }));
  });
  return Object.keys(subset).length ? subset : full;
}

export function rowsToSchema(dbRows) {
  const tables = {};
  Object.entries(dbRows || {}).forEach(([tName, rows]) => {
    const first = rows[0] || {};
    const cols = Object.keys(first);
    const types = Object.fromEntries(
      cols.map((c) => [c, typeof first[c] === 'number' ? 'NUMBER' : 'TEXT'])
    );
    const m = TABLE_KEYS_META[tName] || { pk: cols[0] || '', fk: {} };
    tables[tName] = { cols, types, pk: m.pk, fk: m.fk, rows };
  });
  return { tables };
}
