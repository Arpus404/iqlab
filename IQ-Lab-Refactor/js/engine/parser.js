// js/engine/parser.js — Helpers for SQL string manipulation and component parsing
import { resolveCol } from './utils.js';

export function splitTopLevel(str, delimiter = ',') {
  const out = [];
  let buf = '';
  let depth = 0;
  let quote = null;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (quote) {
      buf += ch;
      if (ch === '\\\\' && i + 1 < str.length) {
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
    if (ch === \"'\" || ch === '\"') {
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

export function stripOuterParens(expr) {
  let s = expr.trim();
  while (s.startsWith('(') && s.endsWith(')')) {
    let depth = 0;
    let quote = null;
    let wrapsAll = true;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (quote) {
        if (ch === '\\\\') { i++; continue; }
        if (ch === quote) quote = null;
        continue;
      }
      if (ch === \"'\" || ch === '\"') { quote = ch; continue; }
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

export function splitBooleanTopLevel(expr, keyword) {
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
      if (ch === '\\\\' && i + 1 < expr.length) { buf += expr[++i]; continue; }
      if (ch === quote) {
        if (expr[i + 1] === quote) buf += expr[++i];
        else quote = null;
      }
      continue;
    }
    if (ch === \"'\" || ch === '\"') {
      quote = ch;
      buf += ch;
      continue;
    }
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);

    if (depth === 0 && !isWordChar(expr[i - 1])) {
      const rest = expr.slice(i);
      if (keyword === 'AND' && /^BETWEEN\\b/i.test(rest)) {
        expectBetweenAnd = true;
      }
      const kwRx = new RegExp(`^${keyword}\\\\b`, 'i');
      const m = rest.match(kwRx);
      if (m && (i === 0 || /\\s|\\)/.test(expr[i - 1])) && /\\s|\\(/.test(expr[i + m[0].length] || ' ')) {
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

export function parseSelectItem(rawItem) {
  const m = rawItem.trim().match(/^(.+?)\\s+AS\\s+([a-zA-Z_][a-zA-Z0-9_]*|`[^`]+`|\"[^\"]+\")$/i);
  if (m) {
    return {
      expr: m[1].trim(),
      alias: m[2].replace(/^[`\"]|[`\"]$/g, '').trim()
    };
  }
  return { expr: rawItem.trim(), alias: null };
}

export function parseAggExpr(expr) {
  const m = expr.trim().match(/^(COUNT|AVG|MIN|MAX|SUM)\\s*\\(\\s*(DISTINCT\\s+)?(\\*|[a-zA-Z0-9_.]+)\\s*\\)$/i);
  if (!m) return null;
  const fn = m[1].toUpperCase();
  const distinct = Boolean(m[2]);
  const arg = m[3];
  const canonical = `${fn}(${distinct ? 'DISTINCT ' : ''}${arg === '*' ? '*' : resolveCol(arg)})`;
  return { fn, distinct, arg, canonical };
}

const ALIAS_PART = '(?:\\\\s+(?:AS\\\\s+)?(?!(?:WHERE|GROUP|HAVING|ORDER|LIMIT|INNER|LEFT|RIGHT|FULL|CROSS|JOIN|ON)\\\\b)([a-zA-Z_][a-zA-Z0-9_]*))?';
export const SELECT_SQL_RX = new RegExp(
  `^SELECT\\\\s+(DISTINCT\\\\s+)?(.+?)\\\\s+FROM\\\\s+([a-zA-Z0-9_]+)${ALIAS_PART}(?:\\\\s*(?:,|\\\\s+(?:(INNER|LEFT)(?:\\\\s+OUTER)?\\\\s+)?JOIN)\\\\s+([a-zA-Z0-9_]+)${ALIAS_PART}(?:\\\\s+ON\\\\s+(.+?))?)?(?:\\\\s+WHERE\\\\s+(.+?))?(?:\\\\s+GROUP\\\\s+BY\\\\s+(.+?))?(?:\\\\s+HAVING\\\\s+(.+?))?(?:\\\\s+ORDER\\\\s+BY\\\\s+(.+?))?(?:\\\\s+LIMIT\\\\s+(\\\\d+))?$`,\
  'is'
);
export function normSQL(raw) {
  const lits = [];
  let s = String(raw || '').trim().replace(/;+\\s*$/, '').replace(/(['\"])((?:\\\\.|(?!\\1).)*)\\1/g, (_, __, b) => {
    lits.push(`'${b}'`);
    return `__L${lits.length - 1}__`;
  });
  s = s.replace(/\\s+/g, ' ').replace(/\\s*([(),=<>!+\\-*/]+)\\s*/g, ' $1 ').replace(/>\\s+=/g, '>=').replace(/<\\s+=/g, '<=').replace(/!\\s+=/g, '!=').replace(/<\\s+>/g, '<>').replace(/\\s+/g, ' ').trim().toLowerCase();
  lits.forEach((v, i) => { s = s.replace(`__l${i}__`, v); });
  return s;
}

