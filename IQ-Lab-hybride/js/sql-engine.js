// js/sql-engine.js — Moteur SQL pédagogique en mémoire (partagé navigateur + tests Node)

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
  const clean = String(expr || '').trim().replace(/^["'`]|["'`]$/g, '');
  const bare = clean.includes('.') ? clean.split('.').pop() : clean;
  return COL_MAP[bare.toLowerCase()] || bare;
}

export function parseLit(tok) {
  const t = String(tok || '').trim();
  if (/^NULL$/i.test(t)) return null;
  const sq = t.match(/^'(.*)'$/s);
  if (sq) return sq[1].replace(/\\'/g, "'").replace(/''/g, "'");
  const dq = t.match(/^"(.*)"$/s);
  if (dq) return dq[1].replace(/\\"/g, '"').replace(/""/g, '"');
  return /^-?\d+(?:\.\d+)?$/.test(t) ? Number(t) : t;
}

function isQuotedOrNumericOrNull(tok) {
  const t = String(tok || '').trim();
  return /^NULL$/i.test(t) || /^'.*'$/s.test(t) || /^".*"$/s.test(t) || /^-?\d+(?:\.\d+)?$/.test(t);
}

export function splitTopLevel(str, delimiter = ',') {
  const out = [];
  let buf = '';
  let depth = 0;
  let quote = null;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (quote) {
      buf += ch;
      if (ch === '\\' && i + 1 < str.length) {
        buf += str[++i];
        continue;
      }
      if (ch === quote) {
        if (str[i + 1] === quote) {
          buf += str[++i];
        } else {
          quote = null;
        }
      }
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      buf += ch;
      continue;
    }
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    if (depth === 0 && ch === delimiter) {
      out.push(buf.trim());
      buf = '';
    } else {
      buf += ch;
    }
  }
  if (buf.trim() || out.length) out.push(buf.trim());
  return out;
}

function stripOuterParens(expr) {
  let s = expr.trim();
  while (s.startsWith('(') && s.endsWith(')')) {
    let depth = 0;
    let quote = null;
    let wrapsAll = true;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (quote) {
        if (ch === '\\') { i++; continue; }
        if (ch === quote) quote = null;
        continue;
      }
      if (ch === "'" || ch === '"') { quote = ch; continue; }
      if (ch === '(') depth++;
      else if (ch === ')') {
        depth--;
        if (depth === 0 && i < s.length - 1) {
          wrapsAll = false;
          break;
        }
      }
    }
    if (!wrapsAll || depth !== 0) break;
    s = s.slice(1, -1).trim();
  }
  return s;
}

function splitBooleanTopLevel(expr, keyword) {
  const parts = [];
  let buf = '';
  let depth = 0;
  let quote = null;
  let expectBetweenAnd = false;

  const isWordChar = (c) => /[a-zA-Z0-9_]/.test(c || '');

  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (quote) {
      buf += ch;
      if (ch === '\\' && i + 1 < expr.length) { buf += expr[++i]; continue; }
      if (ch === quote) {
        if (expr[i + 1] === quote) buf += expr[++i];
        else quote = null;
      }
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      buf += ch;
      continue;
    }
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);

    if (depth === 0 && !isWordChar(expr[i - 1])) {
      const rest = expr.slice(i);
      if (keyword === 'AND' && /^BETWEEN\b/i.test(rest)) {
        expectBetweenAnd = true;
      }
      const kwRx = new RegExp(`^${keyword}\\b`, 'i');
      const m = rest.match(kwRx);
      if (m && (i === 0 || /\s|\)/.test(expr[i - 1])) && /\s|\(/.test(expr[i + m[0].length] || ' ')) {
        if (keyword === 'AND' && expectBetweenAnd) {
          expectBetweenAnd = false;
          buf += m[0];
          i += m[0].length - 1;
          continue;
        }
        parts.push(buf.trim());
        buf = '';
        i += m[0].length - 1;
        continue;
      }
    }
    buf += ch;
  }
  parts.push(buf.trim());
  return parts;
}

export function cmpVal(a, b, op) {
  if (a == null || b == null) return false;
  if (typeof a === 'number' || typeof b === 'number') {
    const na = Number(a);
    const nb = Number(b);
    if (!Number.isNaN(na) && !Number.isNaN(nb)) {
      if (op === '=') return na === nb;
      if (op === '!=' || op === '<>') return na !== nb;
      if (op === '>') return na > nb;
      if (op === '>=') return na >= nb;
      if (op === '<') return na < nb;
      if (op === '<=') return na <= nb;
    }
  }
  const sa = String(a);
  const sb = String(b);
  if (op === '=') return sa.toLowerCase() === sb.toLowerCase();
  if (op === '!=' || op === '<>') return sa.toLowerCase() !== sb.toLowerCase();
  if (op === '>') return sa > sb;
  if (op === '>=') return sa >= sb;
  if (op === '<') return sa < sb;
  if (op === '<=') return sa <= sb;
  return false;
}

function getRowField(row, expr) {
  const clean = String(expr || '').trim().replace(/^["'`]|["'`]$/g, '');
  if (!clean) return { found: false, value: undefined };
  if (clean.includes('.')) {
    const qualKey = clean.toLowerCase();
    if (row.__qual && Object.hasOwn(row.__qual, qualKey)) {
      return { found: true, value: row.__qual[qualKey] };
    }
  }
  const col = resolveCol(clean);
  if (Object.hasOwn(row, col)) return { found: true, value: row[col] };
  const lowerMatch = Object.keys(row).find(k => k.toLowerCase() === col.toLowerCase());
  if (lowerMatch) return { found: true, value: row[lowerMatch] };
  return { found: false, value: undefined };
}

function parseSqlClauseTokens(row, cond) {
  const c = stripOuterParens(cond);
  if (!c) return { ok: true, value: true };

  let m = c.match(/^([a-zA-Z0-9_.]+)\s+IS\s+NOT\s+NULL$/i);
  if (m) {
    const f = getRowField(row, m[1]);
    if (!f.found) return { ok: false };
    return { ok: true, value: f.value !== null && f.value !== undefined && String(f.value).trim() !== '' };
  }

  m = c.match(/^([a-zA-Z0-9_.]+)\s+IS\s+NULL$/i);
  if (m) {
    const f = getRowField(row, m[1]);
    if (!f.found) return { ok: false };
    return { ok: true, value: f.value === null || f.value === undefined || String(f.value).trim() === '' };
  }

  m = c.match(/^([a-zA-Z0-9_.]+)\s+(?:NOT\s+)?BETWEEN\s+(.+?)\s+AND\s+(.+)$/i);
  if (m) {
    const isNot = /\bNOT\s+BETWEEN\b/i.test(c);
    const f = getRowField(row, m[1]);
    if (!f.found || !isQuotedOrNumericOrNull(m[2]) || !isQuotedOrNumericOrNull(m[3])) return { ok: false };
    const rawVal = f.value;
    if (rawVal == null) return { ok: true, value: false };
    const lo = parseLit(m[2]);
    const hi = parseLit(m[3]);
    let inside;
    if (typeof rawVal === 'number' || (typeof lo === 'number' && typeof hi === 'number')) {
      const nv = Number(rawVal);
      inside = !Number.isNaN(nv) && nv >= Number(lo) && nv <= Number(hi);
    } else {
      inside = String(rawVal) >= String(lo) && String(rawVal) <= String(hi);
    }
    return { ok: true, value: isNot ? !inside : inside };
  }

  m = c.match(/^([a-zA-Z0-9_.]+)\s+NOT\s+IN\s*\((.+)\)$/is);
  if (m) {
    const f = getRowField(row, m[1]);
    if (!f.found) return { ok: false };
    const list = splitTopLevel(m[2], ',');
    if (!list.every(isQuotedOrNumericOrNull)) return { ok: false };
    return { ok: true, value: !list.some(item => cmpVal(f.value, parseLit(item), '=')) };
  }

  m = c.match(/^([a-zA-Z0-9_.]+)\s+IN\s*\((.+)\)$/is);
  if (m) {
    const f = getRowField(row, m[1]);
    if (!f.found) return { ok: false };
    const list = splitTopLevel(m[2], ',');
    if (!list.every(isQuotedOrNumericOrNull)) return { ok: false };
    return { ok: true, value: list.some(item => cmpVal(f.value, parseLit(item), '=')) };
  }

  m = c.match(/^([a-zA-Z0-9_.]+)\s+(NOT\s+)?LIKE\s+(['"].*['"])$/is);
  if (m) {
    const f = getRowField(row, m[1]);
    if (!f.found) return { ok: false };
    if (f.value == null) return { ok: true, value: false };
    const v = String(f.value).toLowerCase();
    const pat = String(parseLit(m[3])).toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.');
    const matched = new RegExp(`^${pat}$`).test(v);
    return { ok: true, value: m[2] ? !matched : matched };
  }

  m = c.match(/^([a-zA-Z0-9_.]+)\s*(!=|<>|>=|<=|=|>|<)\s*(.+)$/);
  if (m) {
    const fLeft = getRowField(row, m[1]);
    if (!fLeft.found) return { ok: false };
    const rhsRaw = m[3].trim();
    if (isQuotedOrNumericOrNull(rhsRaw)) {
      return { ok: true, value: cmpVal(fLeft.value, parseLit(rhsRaw), m[2]) };
    }
    if (/^[a-zA-Z_][a-zA-Z0-9_.]*$/.test(rhsRaw)) {
      const fRight = getRowField(row, rhsRaw);
      if (fRight.found) {
        return { ok: true, value: cmpVal(fLeft.value, fRight.value, m[2]) };
      }
    }
    return { ok: false };
  }

  return { ok: false };
}

function evalWhereExpr(row, expr) {
  const trimmed = stripOuterParens(String(expr || ''));
  if (!trimmed) return { ok: true, value: true };
  const orParts = splitBooleanTopLevel(trimmed, 'OR');
  if (orParts.length > 1) {
    let anyTrue = false;
    for (const part of orParts) {
      const res = evalWhereExpr(row, part);
      if (!res.ok) return { ok: false };
      if (res.value) anyTrue = true;
    }
    return { ok: true, value: anyTrue };
  }

  const andParts = splitBooleanTopLevel(trimmed, 'AND');
  if (andParts.length > 1) {
    let allTrue = true;
    for (const part of andParts) {
      const res = evalWhereExpr(row, part);
      if (!res.ok) return { ok: false };
      if (!res.value) allTrue = false;
    }
    return { ok: true, value: allTrue };
  }

  return parseSqlClauseTokens(row, trimmed);
}

export function matchCond(row, cond) {
  const res = evalWhereExpr(row, cond);
  return res.ok ? res.value : false;
}

export function matchWhere(row, w) {
  const res = evalWhereExpr(row, w);
  return res.ok ? res.value : false;
}

function filterRowsWithWhere(rows, whereClause) {
  if (!whereClause) return { ok: true, rows };
  const out = [];
  for (const r of rows) {
    const res = evalWhereExpr(r, whereClause);
    if (!res.ok) return { ok: false, rows: [] };
    if (res.value) out.push(r);
  }
  return { ok: true, rows: out };
}

function parseSelectItem(rawItem) {
  const m = rawItem.trim().match(/^(.+?)\s+AS\s+([a-zA-Z_][a-zA-Z0-9_]*|`[^`]+`|"[^"]+")$/i);
  if (m) {
    return {
      expr: m[1].trim(),
      alias: m[2].replace(/^[`"]|[`"]$/g, '').trim()
    };
  }
  return { expr: rawItem.trim(), alias: null };
}

function parseAggExpr(expr) {
  const m = expr.trim().match(/^(COUNT|AVG|MIN|MAX|SUM)\s*\(\s*(DISTINCT\s+)?(\*|[a-zA-Z0-9_.]+)\s*\)$/i);
  if (!m) return null;
  const fn = m[1].toUpperCase();
  const distinct = Boolean(m[2]);
  const arg = m[3];
  const canonical = `${fn}(${distinct ? 'DISTINCT ' : ''}${arg === '*' ? '*' : resolveCol(arg)})`;
  return { fn, distinct, arg, canonical };
}

function computeAgg(rows, agg) {
  const { fn, distinct, arg } = agg;
  if (fn === 'COUNT') {
    if (arg === '*') return rows.length;
    const vals = rows.map(r => getRowField(r, arg).value).filter(v => v != null);
    return distinct ? new Set(vals.map(v => String(v))).size : vals.length;
  }
  let nums = rows
    .map(r => getRowField(r, arg).value)
    .filter(v => v != null)
    .map(Number)
    .filter(n => !Number.isNaN(n));
  if (distinct) nums = [...new Set(nums)];
  if (!nums.length) return 0;
  const sum = nums.reduce((a, b) => a + b, 0);
  if (fn === 'MIN') return Math.min(...nums);
  if (fn === 'MAX') return Math.max(...nums);
  if (fn === 'AVG') return Math.round((sum / nums.length) * 100) / 100;
  return Math.round(sum * 100) / 100;
}

export function applyOrderLimit(rows, orderClause, limitClause, rowMetaList = null) {
  let paired = rows.map((r, idx) => ({ row: r, meta: rowMetaList ? rowMetaList[idx] : null }));
  if (orderClause) {
    const parts = splitTopLevel(orderClause, ',').filter(Boolean);
    paired.sort((pa, pb) => {
      for (const p of parts) {
        const m = p.match(/^(.+?)(?:\s+(ASC|DESC))?$/i);
        if (!m) continue;
        const expr = m[1].trim();
        const desc = (m[2] || 'ASC').toUpperCase() === 'DESC';
        const agg = parseAggExpr(expr);
        const lookupKey = agg ? agg.canonical : resolveCol(expr);

        const resolveSortVal = ({ row, meta }) => {
          if (Object.hasOwn(row, lookupKey)) return row[lookupKey];
          if (Object.hasOwn(row, expr)) return row[expr];
          if (meta?.aliases && Object.hasOwn(meta.aliases, expr.toLowerCase())) return meta.aliases[expr.toLowerCase()];
          if (meta?.canon && Object.hasOwn(meta.canon, lookupKey)) return meta.canon[lookupKey];
          const f = getRowField(row, expr);
          return f.found ? f.value : undefined;
        };

        const va = resolveSortVal(pa);
        const vb = resolveSortVal(pb);
        let d;
        if (typeof va === 'number' && typeof vb === 'number') d = va - vb;
        else d = String(va ?? '').localeCompare(String(vb ?? ''), 'fr');
        if (d !== 0) return desc ? -d : d;
      }
      return 0;
    });
  }
  if (limitClause) {
    const n = parseInt(String(limitClause).trim(), 10);
    if (!Number.isNaN(n) && n >= 0) paired = paired.slice(0, n);
  }
  return paired.map(p => p.row);
}

function makeJoinedRow(r1, t1Name, a1, r2 = null, t2Name = '', a2 = '') {
  const qual = {};
  const addQual = (rowObj, tbl, alias) => {
    for (const [k, v] of Object.entries(rowObj)) {
      const kl = k.toLowerCase();
      qual[`${tbl.toLowerCase()}.${kl}`] = v;
      if (alias) qual[`${alias.toLowerCase()}.${kl}`] = v;
    }
  };
  const merged = {};
  if (r2) {
    for (const [k, v] of Object.entries(r2)) merged[k] = v;
    addQual(r2, t2Name, a2);
  }
  for (const [k, v] of Object.entries(r1)) merged[k] = v;
  addQual(r1, t1Name, a1);
  Object.defineProperty(merged, '__qual', { value: qual, enumerable: false });
  return merged;
}

function evalHavingExpr(grpRows, havRaw, aliasesMap) {
  const trimmed = stripOuterParens(String(havRaw || ''));
  if (!trimmed) return { ok: true, value: true };
  const orParts = splitBooleanTopLevel(trimmed, 'OR');
  if (orParts.length > 1) {
    let any = false;
    for (const p of orParts) {
      const res = evalHavingExpr(grpRows, p, aliasesMap);
      if (!res.ok) return { ok: false };
      if (res.value) any = true;
    }
    return { ok: true, value: any };
  }
  const andParts = splitBooleanTopLevel(trimmed, 'AND');
  if (andParts.length > 1) {
    let all = true;
    for (const p of andParts) {
      const res = evalHavingExpr(grpRows, p, aliasesMap);
      if (!res.ok) return { ok: false };
      if (!res.value) all = false;
    }
    return { ok: true, value: all };
  }

  const hm = trimmed.match(/^(.+?)\s*(!=|<>|>=|<=|=|>|<)\s*(-?\d+(?:\.\d+)?)$/);
  if (!hm) return { ok: false };
  const lhs = hm[1].trim();
  const op = hm[2];
  const thresh = Number(hm[3]);
  const agg = parseAggExpr(lhs);
  if (agg) {
    return { ok: true, value: cmpVal(computeAgg(grpRows, agg), thresh, op) };
  }
  if (aliasesMap && Object.hasOwn(aliasesMap, lhs.toLowerCase())) {
    return { ok: true, value: cmpVal(aliasesMap[lhs.toLowerCase()], thresh, op) };
  }
  return { ok: false };
}

const ALIAS_PART = '(?:\\s+(?:AS\\s+)?(?!(?:WHERE|GROUP|HAVING|ORDER|LIMIT|INNER|LEFT|RIGHT|FULL|CROSS|JOIN|ON)\\b)([a-zA-Z_][a-zA-Z0-9_]*))?';
const SELECT_SQL_RX = new RegExp(
  `^SELECT\\s+(DISTINCT\\s+)?(.+?)\\s+FROM\\s+([a-zA-Z0-9_]+)${ALIAS_PART}(?:\\s*(?:,|\\s+(?:(INNER|LEFT)(?:\\s+OUTER)?\\s+)?JOIN)\\s+([a-zA-Z0-9_]+)${ALIAS_PART}(?:\\s+ON\\s+(.+?))?)?(?:\\s+WHERE\\s+(.+?))?(?:\\s+GROUP\\s+BY\\s+(.+?))?(?:\\s+HAVING\\s+(.+?))?(?:\\s+ORDER\\s+BY\\s+(.+?))?(?:\\s+LIMIT\\s+(\\d+))?$`,
  'is'
);

export function evalSelect(sql, dbRows) {
  const clean = String(sql || '').trim().replace(/;+\s*$/, '');
  const m = clean.match(SELECT_SQL_RX);
  if (!m) return null;

  let [, distKw, selRaw, t1, a1, joinKind, t2, a2, onRaw, whereRaw, grpRaw, havRaw, ordRaw, limRaw] = m;

  const base1 = dbRows[t1.toLowerCase()];
  if (!base1) return null;

  let rows = base1.map(r => makeJoinedRow(r, t1, a1 || ''));
  if (t2) {
    const base2 = dbRows[t2.toLowerCase()];
    if (!base2) return null;
    const isLeftJoin = /^LEFT$/i.test(joinKind || '');
    const joined = [];
    const nullR2 = {};
    if (base2[0]) Object.keys(base2[0]).forEach(k => { nullR2[k] = null; });

    for (const r1 of base1) {
      let matchedAny = false;
      for (const r2 of base2) {
        const cand = makeJoinedRow(r1, t1, a1 || '', r2, t2, a2 || '');
        if (!onRaw) {
          joined.push(cand);
          matchedAny = true;
        } else {
          const onRes = evalWhereExpr(cand, onRaw);
          if (!onRes.ok) return null;
          if (onRes.value) {
            joined.push(cand);
            matchedAny = true;
          }
        }
      }
      if (isLeftJoin && !matchedAny) {
        joined.push(makeJoinedRow(r1, t1, a1 || '', nullR2, t2, a2 || ''));
      }
    }
    rows = joined;
  }

  const whereFiltered = filterRowsWithWhere(rows, whereRaw);
  if (!whereFiltered.ok) return null;
  rows = whereFiltered.rows;

  const rawItems = splitTopLevel(selRaw, ',').filter(Boolean);
  if (!rawItems.length) return null;
  const parsedItems = rawItems.map(parseSelectItem);
  const aggs = parsedItems.map(it => parseAggExpr(it.expr));

  if (!grpRaw && aggs.every(Boolean)) {
    if (parsedItems.length === 1) {
      const agg = aggs[0];
      return {
        kind: 'scalar',
        label: parsedItems[0].alias || agg.canonical,
        canonical: agg.canonical,
        value: computeAgg(rows, agg),
        count: rows.length
      };
    }
    const obj = {};
    const cols = [];
    const canonicalCols = [];
    const aliases = {};
    const canon = {};
    parsedItems.forEach((it, idx) => {
      const agg = aggs[idx];
      const header = it.alias || agg.canonical;
      const val = computeAgg(rows, agg);
      obj[header] = val;
      cols.push(header);
      canonicalCols.push(agg.canonical);
      canon[agg.canonical] = val;
      if (it.alias) aliases[it.alias.toLowerCase()] = val;
    });
    return { kind: 'table', cols, canonicalCols, rows: [obj] };
  }

  if (grpRaw) {
    const groupCols = splitTopLevel(grpRaw, ',').map(resolveCol).filter(Boolean);
    if (!groupCols.length) return null;
    const groups = new Map();
    for (const r of rows) {
      const key = JSON.stringify(groupCols.map(c => getRowField(r, c).value ?? null));
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(r);
    }

    const outRows = [];
    const metaList = [];
    const cols = parsedItems.map((it, idx) => it.alias || (aggs[idx] ? aggs[idx].canonical : resolveCol(it.expr)));
    const canonicalCols = parsedItems.map((it, idx) => aggs[idx] ? aggs[idx].canonical : resolveCol(it.expr));

    for (const grpRows of groups.values()) {
      const sampleRow = grpRows[0];
      const obj = {};
      const aliases = {};
      const canon = {};
      parsedItems.forEach((it, idx) => {
        const header = cols[idx];
        const canKey = canonicalCols[idx];
        const val = aggs[idx] ? computeAgg(grpRows, aggs[idx]) : (getRowField(sampleRow, it.expr).value ?? null);
        obj[header] = val;
        canon[canKey] = val;
        if (it.alias) aliases[it.alias.toLowerCase()] = val;
      });
      if (havRaw) {
        const hRes = evalHavingExpr(grpRows, havRaw, aliases);
        if (!hRes.ok) return null;
        if (!hRes.value) continue;
      }
      outRows.push(obj);
      metaList.push({ aliases, canon });
    }

    const finalRows = applyOrderLimit(outRows, ordRaw, limRaw, metaList);
    return { kind: 'table', cols, canonicalCols, rows: finalRows };
  }

  let cols;
  let canonicalCols;
  if (parsedItems.length === 1 && parsedItems[0].expr === '*') {
    const sample = rows[0] || base1[0] || {};
    cols = Object.keys(sample);
    canonicalCols = [...cols];
  } else {
    cols = parsedItems.map(it => it.alias || resolveCol(it.expr));
    canonicalCols = parsedItems.map(it => resolveCol(it.expr));
  }

  let projected = rows.map(r => {
    const obj = {};
    const aliases = {};
    const canon = {};
    if (parsedItems.length === 1 && parsedItems[0].expr === '*') {
      cols.forEach(c => {
        obj[c] = r[c] ?? null;
        canon[c] = obj[c];
      });
    } else {
      parsedItems.forEach((it, idx) => {
        const f = getRowField(r, it.expr);
        const val = f.found ? (f.value ?? null) : null;
        const header = cols[idx];
        obj[header] = val;
        canon[canonicalCols[idx]] = val;
        if (it.alias) aliases[it.alias.toLowerCase()] = val;
      });
    }
    return { row: obj, meta: { aliases, canon, qual: r.__qual } };
  });

  if (distKw) {
    const seen = new Set();
    projected = projected.filter(({ row }) => {
      const k = JSON.stringify(row);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }

  const orderedRows = applyOrderLimit(
    projected.map(p => p.row),
    ordRaw,
    limRaw,
    projected.map(p => p.meta)
  );
  return { kind: 'table', cols, canonicalCols, rows: orderedRows };
}

export function evalDML(sql, dbRows) {
  const clean = String(sql || '').trim().replace(/;+\s*$/, '');
  let m = clean.match(/^INSERT\s+INTO\s+([a-zA-Z0-9_]+)\s*(?:\(([^)]+)\)\s*)?VALUES\s*\((.+)\)$/is);
  if (m && dbRows[m[1].toLowerCase()]) {
    const t = m[1].toLowerCase();
    const copy = dbRows[t].map(r => ({ ...r }));
    const schemaCols = Object.keys(copy[0] || {});
    const cols = m[2] ? splitTopLevel(m[2], ',').map(resolveCol) : schemaCols;
    const vals = splitTopLevel(m[3], ',').map(parseLit);
    if (cols.length !== vals.length) return null;
    const newRow = {};
    schemaCols.forEach(c => { newRow[c] = null; });
    cols.forEach((c, i) => { newRow[c] = vals[i] ?? null; });
    copy.push(newRow);
    return {
      kind: 'dml',
      op: 'INSERT',
      table: t,
      summary: `1 ligne ajoutée dans \`${t}\` (simulation en mémoire).`,
      cols: Object.keys(copy[0] || newRow),
      rows: copy.slice(-4),
      allRows: copy
    };
  }

  m = clean.match(/^UPDATE\s+([a-zA-Z0-9_]+)\s+SET\s+(.+?)(?:\s+WHERE\s+(.+))?$/is);
  if (m && dbRows[m[1].toLowerCase()]) {
    const t = m[1].toLowerCase();
    const copy = dbRows[t].map(r => ({ ...r }));
    const setParts = splitTopLevel(m[2], ',').filter(Boolean);
    const sets = [];
    for (const p of setParts) {
      const eqIdx = p.indexOf('=');
      if (eqIdx < 1) return null;
      sets.push([resolveCol(p.slice(0, eqIdx)), p.slice(eqIdx + 1).trim()]);
    }
    let touched = 0;
    for (const r of copy) {
      const wRes = m[3] ? evalWhereExpr(r, m[3]) : { ok: true, value: true };
      if (!wRes.ok) return null;
      if (wRes.value) {
        for (const [k, expr] of sets) {
          const arith = expr.match(/^([a-zA-Z0-9_.]+)\s*([+\-*/])\s*(-?\d+(?:\.\d+)?)$/);
          if (arith && typeof r[k] === 'number') {
            const rhs = Number(arith[3]);
            const base = Number(r[resolveCol(arith[1])] ?? r[k]);
            let next = base;
            if (arith[2] === '+') next = base + rhs;
            else if (arith[2] === '-') next = base - rhs;
            else if (arith[2] === '*') next = base * rhs;
            else if (arith[2] === '/' && rhs !== 0) next = base / rhs;
            r[k] = Math.round(next * 100) / 100;
          } else {
            r[k] = parseLit(expr);
          }
        }
        touched++;
      }
    }
    return {
      kind: 'dml',
      op: 'UPDATE',
      table: t,
      summary: `${touched} ligne(s) mise(s) à jour dans \`${t}\` (simulation en mémoire).`,
      cols: Object.keys(copy[0] || {}),
      rows: copy,
      allRows: copy
    };
  }

  m = clean.match(/^DELETE\s+FROM\s+([a-zA-Z0-9_]+)(?:\s+WHERE\s+(.+))?$/is);
  if (m && dbRows[m[1].toLowerCase()]) {
    const t = m[1].toLowerCase();
    const before = dbRows[t].length;
    const copy = [];
    for (const r of dbRows[t]) {
      if (!m[2]) continue;
      const wRes = evalWhereExpr(r, m[2]);
      if (!wRes.ok) return null;
      if (!wRes.value) copy.push({ ...r });
    }
    return {
      kind: 'dml',
      op: 'DELETE',
      table: t,
      summary: `${before - copy.length} ligne(s) supprimée(s) de \`${t}\` (simulation en mémoire).`,
      cols: copy.length ? Object.keys(copy[0]) : Object.keys(dbRows[t][0] || {}),
      rows: copy,
      allRows: copy
    };
  }

  return null;
}

export function normSQL(raw) {
  const lits = [];
  let s = String(raw || '').trim().replace(/;+\s*$/, '').replace(/(['"])((?:\\.|(?!\1).)*)\1/g, (_, __, b) => {
    lits.push(`'${b}'`);
    return `__L${lits.length - 1}__`;
  });
  s = s.replace(/\s+/g, ' ').replace(/\s*([(),=<>!+\-*/]+)\s*/g, ' $1 ').replace(/>\s+=/g, '>=').replace(/<\s+=/g, '<=').replace(/!\s+=/g, '!=').replace(/<\s+>/g, '<>').replace(/\s+/g, ' ').trim().toLowerCase();
  lits.forEach((v, i) => { s = s.replace(`__l${i}__`, v); });
  return s;
}

export function sameSelectResult(userSql, expectedSql, dbRows) {
  if (!/^\s*SELECT\b/i.test(userSql) || !/^\s*SELECT\b/i.test(expectedSql)) return false;
  const actual = evalSelect(userSql, dbRows);
  const expected = evalSelect(expectedSql, dbRows);
  if (!actual || !expected || actual.kind !== expected.kind) return false;
  if (actual.kind === 'scalar') return actual.value === expected.value;
  const actualCan = actual.canonicalCols || actual.cols || [];
  const expectedCan = expected.canonicalCols || expected.cols || [];
  if (JSON.stringify(actualCan) !== JSON.stringify(expectedCan)) return false;

  const projectCanonical = (res) => (res.rows || []).map(row => JSON.stringify((res.cols || []).map(col => row[col] ?? null)));
  const actualRows = projectCanonical(actual);
  const expectedRows = projectCanonical(expected);
  if (!/\bORDER\s+BY\b/i.test(userSql) && !/\bORDER\s+BY\b/i.test(expectedSql)) {
    actualRows.sort();
    expectedRows.sort();
  }
  return JSON.stringify(actualRows) === JSON.stringify(expectedRows);
}

export function sameDmlResult(userSql, expectedSql, dbRows) {
  if (/^\s*SELECT\b/i.test(userSql) || /^\s*SELECT\b/i.test(expectedSql)) return false;
  const actual = evalDML(userSql, dbRows);
  const expected = evalDML(expectedSql, dbRows);
  if (!actual || !expected) return false;
  if (actual.op !== expected.op || actual.table !== expected.table) return false;
  return JSON.stringify(actual.allRows) === JSON.stringify(expected.allRows);
}
