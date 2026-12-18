// js/engine/data.js — Default database rows
export const DEFAULT_DB_ROWS = {
  employer: [
    { Id: 1, Nom: 'Gauthier', Prenom: 'Nelly', Age: 41, Salaire: 1650.99, Ville: 'Cergy', Code_postal: '95200', Ref: 'LIL01' },
    { Id: 2, Nom: 'Dupont', Prenom: 'Eric', Age: 52, Salaire: 1875.78, Ville: 'Nice', Code_postal: null, Ref: 'HAV01' },
    { Id: 3, Nom: 'Perez', Prenom: 'Frederic', Age: 27, Salaire: 1200.89, Ville: 'Nice', Code_postal: '06120', Ref: 'LIL02' },
    { Id: 4, Nom: 'Coquet', Prenom: 'Alex', Age: 41, Salaire: 1700.92, Ville: 'Lille', Code_postal: null, Ref: 'LIL01' }
  ],
  achat: [
    { id: 1, client: 'Pierre', tarif: 102, date: '2012-10-23' },
    { id: 2, client: 'Simon', tarif: 47, date: '2012-10-27' },
    { id: 3, client: 'Marie', tarif: 18, date: '2012-11-05' },
    { id: 4, client: 'Marie', tarif: 20, date: '2012-11-14' },
    { id: 5, client: 'Pierre', tarif: 160, date: '2012-12-03' }
  ],
  agence: [
    { Ref: 'LIL01', Localite: 'Lille', Region: 'Nord-Pas-de-Calais' },
    { Ref: 'LIL02', Localite: 'Lille', Region: 'Nord-Pas-de-Calais' },
    { Ref: 'HAV01', Localite: 'Havre', Region: 'Normandie' }
  ],
  utilisateur: [
    { Id: 1, Nom: 'Gauthier', Prenom: 'Nelly', Email: 'nelly@yahoo.fr', Age: 41, Pays: 'Fr', Ville: 'Cergy', Code_postal: '95200' },
    { Id: 2, Nom: 'Dupont', Prenom: 'Eric', Email: 'eric@gmail.fr', Age: null, Pays: 'Fr', Ville: 'Nice', Code_postal: '06120' }
  ]
};

export function cloneDefaultDbRows() {
  return Object.fromEntries(
    Object.entries(DEFAULT_DB_ROWS).map(([k, rows]) => [k, rows.map(r => ({ ...r }))])
  );
}
