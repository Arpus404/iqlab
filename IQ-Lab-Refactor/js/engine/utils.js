// js/engine/utils.js — Helper functions for SQL parsing and comparison
export const COL_MAP = {
  id: 'Id',
  nom: 'Nom',
  prenom: 'Prenom',
  age: 'Age',
  salaire: 'Salaire',
  ville: 'Ville',
  code_postal: 'Code_postal',
  ref: 'Ref',
  client: 'client',
  tarif: 'tarif',
  date: 'date',
  localite: 'Localite',
  region: 'Region',
  email: 'Email',
  pays: 'Pays'
};

export function resolveCol(expr) {
  const clean = String(expr || '').trim().replace(/^[\"'`]|[\"'`]$/g, '');
  const bare = clean.includes('.') ? clean.split('.').pop() : clean;
  return COL_MAP[bare.toLowerCase()] || bare;
}

export function parseLit(tok) {
  const t = String(tok || '').trim();
  if (/^NULL$/i.test(t)) return null;
  const sq = t.match(/^'(.*)'$/s);
  if (sq) return sq[1].replace(/\\\\'/g, "'\").replace(/''/g, "'\");
  const dq = t.match(/^\"(.*)\"$/s);
  if (dq) return dq[1].replace(/\\\\\"/g, '\"').replace(/\"\"/g, '\"');
  return /^-?\\d+(?:\\.\\d+)?$/.test(t) ? Number(t) : t;
}

export function isQuotedOrNumericOrNull(tok) {
  const t = String(tok || '').trim();
  return /^NULL$/i.test(t) || /^'.*'$/s.test(t) || /^\".*\"$/s.test(t) || /^-?\\d+(?:\\.\\d+)?$/.test(t);
}
