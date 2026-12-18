// js/engine/executor.js — Execution and data processing logic
import { resolveCol, parseLit } from './utils.js';
import { stripOuterParens, splitBooleanTopLevel, splitTopLevel, parseSelectItem, parseAggExpr } from './parser.js';
import { parseSqlClauseTokens, evalWhereExpr, getRowField, cmpVal, filterRowsWithWhere, evalHavingExpr } from './validator.js';

export function computeAgg(rows, agg) {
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

export function makeJoinedRow(r1, t1Name, a1, r2 = null, t2Name = '', a2 = '') {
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
export function applyOrderLimit(rows, orderClause, limitClause, rowMetaList = null) {
  let paired = rows.map((r, idx) => ({ row: r, meta: rowMetaList ? rowMetaList[idx] : null }));
  if (orderClause) {
    const parts = splitTopLevel(orderClause, ',').filter(Boolean);
    paired.sort((pa, pb) => {
      for (const p of parts) {
        const m = p.match(/^(.+?)(?:\\s+(ASC|DESC))?$/i);
        if (!m) continue;
        const expr = m[1].trim();
        const desc = (m[2] || 'ASC').toUpperCase() === 'DESC';
        const agg = parseAggExpr(expr); // This will be in parser.js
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
export function evalSelect(sql, dbRows) {
  const clean = String(sql || '').trim().replace(/;+\\s*$/, '');
  const m = clean.match(/^SELECT\\\\s+(DISTINCT\\\\s+)?(.+?)\\\\\\s+FROM\\\\s+([a-zA-Z0-9_]+)$(?:\\\\s*(?:,|\\\\s+(?:(INNER|LEFT)(?:\\\\s+OUTER)?\\\\s+)?JOIN)\\\\\\s+([a-zA-Z0-9_]+)$(?:\\\\s+ON\\\\s+(.+?))?)?(?:\\\\s+WHERE\\\\s+(.+?))?(?:\\\\s+GROUP\\\\s+BY\\\\s+(.+?))?(?:\\\\s+HAVING\\\\s+(.+?))?(?:\\\\s+ORDER\\\\s+BY\\\\s+(.+?))?(?:\\\\s+LIMIT\\\\s+(\\\\d+))?$/is);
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
      const header = it.alias || aggs[idx].canonical;
      const val = computeAgg(rows, aggs[idx]);
      obj[header] = val;
      cols.push(header);
      canonicalCols.push(aggs[idx].canonical);
      canon[aggs[idx].canonical] = val;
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
export function evalDML(sql, dbRows) {
  const clean = String(sql || '').trim().replace(/;+\\s*$/, '');
  let m = clean.match(/^INSERT\\s+INTO\\s+([a-zA-Z0-9_]+)\\s*(?:\\(([^)]+)\\)\\s*)?VALUES\\s*\\((.+)\\)$/is);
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
      summary: `1 ligne ajoutée dans \\`${t}\\` (simulation en mémoire).`,
      cols: Object.keys(copy[0] || newRow),
      rows: copy.slice(-4),
      allRows: copy
    };
  }

  m = clean.match(/^UPDATE\\s+([a-zA-Z0-9_]+)\\s+SET\\s+(.+?)(?:\\s+WHERE\\s+(.+))?$/is);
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
          const arith = expr.match(/^([a-zA-Z0-9_.]+)\\s*([+\\-*/])\\s*(-?\\d+(?:\\.\\d+)?)$/);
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
      summary: `${touched} ligne(s) mise(s) à jour dans \\`${t}\\` (simulation en mémoire).`,
      cols: Object.keys(copy[0] || {}),
      rows: copy,
      allRows: copy
    };
  }

  m = clean.match(/^DELETE\\s+FROM\\s+([a-zA-Z0-9_]+)(?:\\s+WHERE\\s+(.+))?$/is);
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
      summary: `${before - copy.length} ligne(s) supprimée(s) de \\`${t}\\` (simulation en mémoire).`,
      cols: copy.length ? Object.keys(copy[0]) : Object.keys(dbRows[t][0] || {}),
      rows: copy,
      allRows: copy
    };


  }



export function parseAggExpr(expr) {
  const m = expr.trim().match(/^(COUNT|AVG|MIN|MAX|SUM)\\\\s*\\\\(\\\\s*(DISTINCT\\\\s+)?(\\\\*|[a-zA-Z0-9_.]+)\\\\s*\\\\)$/i);
  if (!m) return null;
  const fn = m[1].toUpperCase();
  const distinct = Boolean(m[2]);
  const arg = m[3];
  const canonical = `${fn}(${distinct ? 'DISTINCT ' : ''}${arg === '*' ? '*' : resolveCol(arg)})`;
  return { fn, distinct, arg, canonical };
}


  return null;
}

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

  return paired.map(p => p.row);
}

  return merged;
}

