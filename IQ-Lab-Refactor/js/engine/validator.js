// js/engine/validator.js — Validation and filtering logic
import { resolveCol, parseLit, isQuotedOrNumericOrNull } from './utils.js';
import { stripOuterParens, splitBooleanTopLevel } from './parser.js';
import { computeAgg } from './executor.js';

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

export function getRowField(row, expr) {
  const clean = String(expr || '').trim().replace(/^[\"'`]|[\"'`]$/g, '');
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

export function parseSqlClauseTokens(row, cond) {
  const c = stripOuterParens(cond);
  if (!c) return { ok: true, value: true };

  let m = c.match(/^([a-zA-Z0-9_.]+)\\s+IS\\s+NOT\\s+NULL$/i);
  if (m) {
    const f = getRowField(row, m[1]);
    if (!f.found) return { ok: false };
    return { ok: true, value: f.value !== null && f.value !== undefined && String(f.value).trim() !== '' };
  }

  m = c.match(/^([a-zA-Z0-9_.]+)\\s+IS\\s+NULL$/i);
  if (m) {
    const f = getRowField(row, m[1]);
    if (!f.found) return { ok: false };
    return { ok: true, value: f.value === null || f.value === undefined || String(f.value).trim() === '' };
  }

  m = c.match(/^([a-zA-Z0-9_.]+)\\s+(?:NOT\\s+)?BETWEEN\\s+(.+?)\\s+AND\\s+(.+)$/i);
  if (m) {
    const isNot = /\\bNOT\\s+BETWEEN\\b/i.test(c);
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

  m = c.match(/^([a-zA-Z0-9_.]+)\\s+NOT\\s+IN\\s*\\((.+)\\)$/is);
  if (m) {
    const f = getRowField(row, m[1]);
    if (!f.found) return { ok: false };
    const list = splitTopLevel(m[2], ',');
    if (!list.every(isQuotedOrNumericOrNull)) return { ok: false };
    return { ok: true, value: !list.some(item => cmpVal(f.value, parseLit(item), '=')) };
  }

  m = c.match(/^([a-zA-Z0-9_.]+)\\s+IN\\s*\\((.+)\\)$/is);
  if (m) {
    const f = getRowField(row, m[1]);
    if (!f.found) return { ok: false };
    const list = splitTopLevel(m[2], ',');
    if (!list.every(isQuotedOrNumericOrNull)) return { ok: false };
    return { ok: true, value: list.some(item => cmpVal(f.value, parseLit(item), '=')) };
  }

  m = c.match(/^([a-zA-Z0-9_.]+)\\s+(NOT\\s+)?LIKE\\s+(['\"].*['\"])$/is);
  if (m) {
    const f = getRowField(row, m[1]);
    if (!f.found) return { ok: false };
    if (f.value == null) return { ok: true, value: false };
    const v = String(f.value).toLowerCase();
    const pat = String(parseLit(m[3])).toLowerCase().replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&').replace(/%/g, '.*').replace(/_/g, '.');
    const matched = new RegExp(`^${pat}$`).test(v);
    return { ok: true, value: m[2] ? !matched : matched };
  }

  m = c.match(/^([a-zA-Z0-9_.]+)\\s*(!=|<>|>=|<=|=|>|<)\\s*(.+)$/);
  if (m) {
    const fLeft = getRowField(row, m[1]);
    if (!fLeft.found) return { ok: false };
    const rhsRaw = m[3].trim();
    if (isQuotedOrNumericOrNull(rhsRaw)) {
      return { ok: true, value: cmpVal(fLeft.value, parseLit(rhsRaw), m[2]) };
    }
    if (/^[a-zA-Z_][a-zA-Z0-9_.]*$/.test(rhsRaw)) {
      const fRight = getRowField(row, rhsRaw);

export function evalWhereExpr(row, expr) {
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

export function filterRowsWithWhere(rows, whereClause) {
  if (!whereClause) return { ok: true, rows };
  const out = [];
  for (const r of rows) {
    const res = evalWhereExpr(r, whereClause);
    if (!res.ok) return { ok: false, rows: [] };
    if (res.value) out.push(r);
  }
  return { ok: true, rows: out };
}

export function evalHavingExpr(grpRows, havRaw, aliasesMap) {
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

  const hm = trimmed.match(/^([a-zA-Z0-9_.]+)\\\\s*(!=|<>|>=|<=|=|>|<)\\\\s*(-?\\\\d+(?:\\\\.\\\\d+)?)$/);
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

export function sameSelectResult(userSql, expectedSql, dbRows) {
  if (/^\\\\s*SELECT\\\\b/i.test(userSql) || /^\\\\s*SELECT\\\\b/i.test(expectedSql)) return false;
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
  if (!/\\\\bORDER\\\\s+BY\\\\b/i.test(userSql) && !/\\\\bORDER\\\\s+BY\\\\b/i.test(expectedSql)) {
    actualRows.sort();
    expectedRows.sort();
  }
  return JSON.stringify(actualRows) === JSON.stringify(expectedRows);
}

export function sameDmlResult(userSql, expectedSql, dbRows) {
  if (/^\\\\s*SELECT\\\\b/i.test(userSql) || /^\\\\s*SELECT\\\\b/i.test(expectedSql)) return false;
  const actual = evalDML(userSql, dbRows);
  const expected = evalDML(expectedSql, dbRows);
  if (!actual || !expected) return false;
  if (actual.op !== expected.op || actual.table !== expected.table) return false;
  return JSON.stringify(actual.allRows) === JSON.stringify(expected.allRows);
}

export function evalHavingExpr(grpRows, havRaw, aliasesMap) {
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

  const hm = trimmed.match(/^(.+?)\\s*(!=|<>|>=|<=|=|>|<)\\s*(-?\\\\d+(?:\\\\.\\\\d+)?)$/);
  if (!hm) return { ok: false };
  const lhs = hm[1].trim();
  const op = hm[2];
  const thresh = Number(hm[3]);
  const agg = parseAggExpr(lhs);

export function sameSelectResult(userSql, expectedSql, dbRows) {
  if (/^\\s*SELECT\\b/i.test(userSql) || /^\\s*SELECT\\b/i.test(expectedSql)) return false;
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
  if (!/\\bORDER\\s+BY\\b/i.test(userSql) && !/\\bORDER\\s+BY\\b/i.test(expectedSql)) {
    actualRows.sort();
    expectedRows.sort();
  }
  return JSON.stringify(actualRows) === JSON.stringify(expectedRows);
}

export function sameDmlResult(userSql, expectedSql, dbRows) {
  if (/^\\s*SELECT\\b/i.test(userSql) || /^\\s*SELECT\\b/i.test(expectedSql)) return false;
  const actual = evalDML(userSql, dbRows);
  const expected = evalDML(expectedSql, dbRows);
  if (!actual || !expected) return false;
  if (actual.op !== expected.op || actual.table !== expected.table) return false;
  return JSON.stringify(actual.allRows) === JSON.stringify(expected.allRows);
}

  if (agg) {
    return { ok: true, value: cmpVal(computeAgg(grpRows, agg), thresh, op); }
  }
  if (aliasesMap && Object.hasOwn(aliasesMap, lhs.toLowerCase())) {
    return { ok: true, value: cmpVal(aliasesMap[lhs.toLowerCase()], thresh, op); }
  }
  return { ok: false };
}

      if (fRight.found) {
        return { ok: true, value: cmpVal(fLeft.value, fRight.value, m[2]) };
      }
    }
    return { ok: false };
  }

  return { ok: false };
}

  return { found: false, value: undefined };
}
