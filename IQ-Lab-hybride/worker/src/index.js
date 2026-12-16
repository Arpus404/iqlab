const DEFAULT_ORIGINS = [
  "https://arpus404.github.io",
  "http://localhost:8000",
  "http://127.0.0.1:8000",
  "http://localhost:5500",
  "http://127.0.0.1:5500",
];

const MAX_BODY_BYTES = 12_000;
const MAX_PROGRESS_BYTES = 260_000;
const MAX_FEEDBACK_BYTES = 4_000;
const MAX_FEEDBACK_TEXT = 1_000;
const MAX_TEXT = 2_500;
const AI_MODEL_DEFAULT = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const GEMINI_MODEL_DEFAULT = "gemini-3.5-flash-lite";
const AI_TIMEOUT_MS = 18_000;
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 jours

const FEEDBACK_CATEGORIES = new Set([
  "Idée / Suggestion",
  "Bug / Problème",
  "Cours / Exercices",
  "UI / Design",
  "Autre",
]);

const SCHEMA_COLUMNS = Object.freeze({
  employer: new Set(["id", "nom", "prenom", "age", "salaire", "ville", "code_postal", "ref"]),
  achat: new Set(["id", "client", "tarif", "date"]),
  agence: new Set(["ref", "localite", "region"]),
  utilisateur: new Set(["id", "nom", "prenom", "email", "age", "pays", "ville", "code_postal"]),
});

const ALLOWED_SQL_CONCEPTS = Object.freeze([
  "SELECT",
  "WHERE",
  "ORDER BY",
  "Agrégation",
  "JOIN",
  "GROUP BY",
  "DML",
]);

const ALLOWED_SQL_CONCEPT_SET = new Set(ALLOWED_SQL_CONCEPTS);
const ALLOWED_DIFFS = new Set(["Débutant", "Intermédiaire", "Avancé", "Expert"]);
const ALLOWED_REQUEST_DIFFS = new Set(["Toutes", "Débutant", "Intermédiaire", "Avancé", "Expert"]);
const ALLOWED_GENERATION_MODES = new Set(["hybrid", "gemini"]);

const CODE_DOMAINS = Object.freeze({
  CPP: "C++ POO",
  MICROPYTHON: "MicroPython sur ESP32",
  PYTHON: "Python",
  WEB: "HTML CSS JavaScript",
  PHPAJAX: "PHP et AJAX",
  FLASK: "Flask Python",
});

const CONCEPT_MAP = Object.freeze({
  SELECT: "SELECT",
  DISTINCT: "SELECT",
  WHERE: "WHERE",
  FILTRE: "WHERE",
  FILTRES: "WHERE",
  BETWEEN: "WHERE",
  IN: "WHERE",
  LIKE: "WHERE",
  "IS NOT NULL": "WHERE",
  "IS NULL": "WHERE",
  "ORDER BY": "ORDER BY",
  ORDER_BY: "ORDER BY",
  ORDERBY: "ORDER BY",
  TRI: "ORDER BY",
  LIMIT: "ORDER BY",
  AGGREGATION: "Agrégation",
  AGGREGATE: "Agrégation",
  AGREGATION: "Agrégation",
  "FONCTIONS D'AGREGATION": "Agrégation",
  COUNT: "Agrégation",
  AVG: "Agrégation",
  MIN: "Agrégation",
  MAX: "Agrégation",
  SUM: "Agrégation",
  JOIN: "JOIN",
  "INNER JOIN": "JOIN",
  "LEFT JOIN": "JOIN",
  "RIGHT JOIN": "JOIN",
  "OUTER JOIN": "JOIN",
  "CROSS JOIN": "JOIN",
  "NATURAL JOIN": "JOIN",
  JOINTURE: "JOIN",
  JOINTURES: "JOIN",
  "GROUP BY": "GROUP BY",
  GROUP_BY: "GROUP BY",
  GROUPBY: "GROUP BY",
  HAVING: "GROUP BY",
  REGROUPEMENT: "GROUP BY",
  DML: "DML",
  INSERT: "DML",
  "INSERT INTO": "DML",
  UPDATE: "DML",
  DELETE: "DML",
  "DELETE FROM": "DML",
  MODIFICATION: "DML",
});

const DIFFICULTY_MAP = Object.freeze({
  BEGINNER: "Débutant",
  EASY: "Débutant",
  DEBUTANT: "Débutant",
  MEDIUM: "Intermédiaire",
  INTERMEDIATE: "Intermédiaire",
  MOYEN: "Intermédiaire",
  ADVANCED: "Avancé",
  AVANCE: "Avancé",
  HARD: "Expert",
  DIFFICILE: "Expert",
  EXPERT: "Expert",
});

const SORTED_CONCEPT_ALIASES = Object.entries(CONCEPT_MAP)
  .sort((a, b) => b[0].length - a[0].length)
  .map(([alias, canonical]) => [
    new RegExp(`\\b${alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`),
    canonical,
  ]);

const SQL_CLAUSE_KEYWORDS = new Set([
  "SELECT", "DISTINCT", "FROM", "WHERE", "AND", "OR", "NOT",
  "BETWEEN", "IN", "LIKE", "IS", "NULL", "TRUE", "FALSE",
  "ORDER", "BY", "ASC", "DESC", "LIMIT", "GROUP", "HAVING",
  "INNER", "LEFT", "JOIN", "ON", "AS",
  "COUNT", "AVG", "MIN", "MAX", "SUM",
  "INSERT", "INTO", "VALUES", "UPDATE", "SET", "DELETE",
]);

const RX_DML_START = /^\s*(INSERT|UPDATE|DELETE)\b/;
const RX_GROUP_BY = /\b(GROUP\s+BY|HAVING)\b/;
const RX_JOIN = /\bJOIN\b/;
const RX_AGG = /\b(COUNT|AVG|MIN|MAX|SUM)\s*\(/;
const RX_ORDER_BY = /\bORDER\s+BY\b/;
const RX_WHERE = /\bWHERE\b/;
const RX_SELECT_START = /^\s*SELECT\b/;

const RX_STRINGS = /'(?:\\.|''|[^'])*'|"(?:\\.|""|[^"])*"/g;
const RX_SQL_COMMENTS = /--[^\r\n]*|\/\*[\s\S]*?\*\//g;
const RX_ALLOWED_START = /^(SELECT|INSERT\s+INTO|UPDATE|DELETE\s+FROM)\b/i;
const RX_SUBQUERY = /\(\s*SELECT\b/i;
const RX_UNSUPPORTED_CLAUSES = /\b(UNION|INTERSECT|EXCEPT|WITH|CASE|OVER)\b/i;
const RX_UNSUPPORTED_JOINS = /\b(RIGHT|FULL|CROSS|NATURAL)\s+(?:OUTER\s+)?JOIN\b/i;
const RX_UNSUPPORTED_FUNCS = /\b(YEAR|MONTH|DAY|NOW|CURDATE|DATE_FORMAT|CONCAT|UPPER|LOWER|LENGTH|SUBSTRING|SUBSTR|ROUND|COALESCE|IFNULL|IF)\s*\(/i;
const RX_WRITE_STMT = /^\s*(UPDATE|DELETE)\b/i;
const RX_HAVING = /\bHAVING\b/i;
const RX_HAS_GROUP_BY = /\bGROUP\s+BY\b/i;

const ALIAS_PART = "(?:\\s+(?:AS\\s+)?(?!(?:WHERE|GROUP|HAVING|ORDER|LIMIT|INNER|LEFT|RIGHT|FULL|CROSS|JOIN|ON|SET)\\b)([a-zA-Z_][a-zA-Z0-9_]*))?";
const RX_FROM_CLAUSE = new RegExp(`\\bFROM\\s+([a-zA-Z_][a-zA-Z0-9_]*)${ALIAS_PART}`, "i");
const RX_JOIN_CLAUSE = new RegExp(`^(?:\\s*,\\s*|\\s+(?:(?:INNER|LEFT)(?:\\s+OUTER)?\\s+)?JOIN\\s+)([a-zA-Z_][a-zA-Z0-9_]*)${ALIAS_PART}`, "i");
const RX_INSERT_CLAUSE = /^INSERT\s+INTO\s+([a-zA-Z_][a-zA-Z0-9_]*)/i;
const RX_UPDATE_CLAUSE = /^UPDATE\s+([a-zA-Z_][a-zA-Z0-9_]*)/i;
const RX_DELETE_CLAUSE = /^DELETE\s+FROM\s+([a-zA-Z_][a-zA-Z0-9_]*)/i;
const RX_COL_ALIAS = /\bAS\s+([a-zA-Z_][a-zA-Z0-9_]*)/gi;
const RX_QUALIFIED_COL = /\b([a-zA-Z_][a-zA-Z0-9_]*)\.([a-zA-Z_][a-zA-Z0-9_]*)\b/g;
const RX_STRIP_QUALIFIED = /\b[a-zA-Z_][a-zA-Z0-9_]*\.[a-zA-Z_][a-zA-Z0-9_]*\b/g;
const RX_IDENT = /\b([a-zA-Z_][a-zA-Z0-9_]*)\b/g;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

const STATIC_MIME_MAP = Object.freeze({
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
});

function inferMimeType(pathname) {
  const lower = String(pathname || "").toLowerCase();
  for (const [ext, mime] of Object.entries(STATIC_MIME_MAP)) {
    if (lower.endsWith(ext)) return mime;
  }
  return "";
}

async function serveStaticAsset(request, env, url) {
  if (!env?.ASSETS || typeof env.ASSETS.fetch !== "function") {
    return jsonResponse({ error: "Route introuvable." }, 404);
  }

  const assetRes = await env.ASSETS.fetch(request);
  const headers = new Headers(assetRes.headers);
  const currentType = (headers.get("Content-Type") || "").trim();
  const inferredType = inferMimeType(url.pathname);

  if (inferredType && (!currentType || currentType === "application/octet-stream")) {
    headers.set("Content-Type", inferredType);
  }
  headers.set("X-Content-Type-Options", "nosniff");

  return new Response(assetRes.body, {
    status: assetRes.status,
    statusText: assetRes.statusText,
    headers,
  });
}

const originsCache = new Map();
function getAllowedOriginSet(env) {
  const raw = typeof env?.ALLOWED_ORIGINS === "string" ? env.ALLOWED_ORIGINS : "";
  const cached = originsCache.get(raw);
  if (cached) return cached;

  const list = raw
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
  const set = new Set(list.length ? list : DEFAULT_ORIGINS);

  if (originsCache.size > 64) originsCache.clear();
  originsCache.set(raw, set);
  return set;
}

function buildCorsHeaders(origin, env) {
  const headers = new Headers({
    "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  });
  if (origin && getAllowedOriginSet(env).has(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
  }
  return headers;
}

function jsonResponse(data, status = 200, extraHeaders) {
  const headers = new Headers(extraHeaders || {});
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "no-referrer");
  return new Response(JSON.stringify(data), { status, headers });
}

function cleanText(value, fallback, max = 120) {
  if (typeof value !== "string") return fallback;
  let out = "";
  const limit = Math.min(value.length, max * 2);
  for (let i = 0; i < limit && out.length < max; i++) {
    const code = value.charCodeAt(i);
    out += code < 0x20 || code === 0x7f ? " " : value[i];
  }
  const trimmed = out.trim();
  return trimmed || fallback;
}

// --- Authentification & D1 helpers ---

function toHex(buf) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function fromHex(hex) {
  if (typeof hex !== "string" || hex.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(hex)) {
    throw new Error("Format hex invalide.");
  }
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function toBase64Url(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str) {
  const b64 = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function timingSafeEqualHex(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function hashPassword(password, saltHex) {
  const key = await crypto.subtle.importKey(
    "raw",
    textEncoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: fromHex(saltHex), iterations: 100_000, hash: "SHA-256" },
    key,
    256
  );
  return toHex(bits);
}

async function signSessionToken(payloadObj, secret) {
  if (!secret) throw new Error("AUTH_SECRET manquant.");
  const payloadBytes = textEncoder.encode(JSON.stringify(payloadObj));
  const payloadB64 = toBase64Url(payloadBytes);
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    textEncoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", cryptoKey, textEncoder.encode(payloadB64));
  return `${payloadB64}.${toHex(sig)}`;
}

async function verifySessionToken(token, secret) {
  if (!token || !secret || typeof token !== "string" || !token.includes(".")) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sigHex] = parts;
  if (!payloadB64 || !sigHex || !/^[0-9a-fA-F]+$/.test(sigHex)) return null;

  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    textEncoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"]
  );
  const valid = await crypto.subtle.verify(
    "HMAC",
    cryptoKey,
    fromHex(sigHex),
    textEncoder.encode(payloadB64)
  );
  if (!valid) return null;

  try {
    const data = JSON.parse(textDecoder.decode(fromBase64Url(payloadB64)));
    if (!data || typeof data.sub !== "number" || typeof data.exp !== "number") return null;
    if (Date.now() > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

function getBearerToken(request) {
  const auth = request.headers.get("Authorization") || "";
  const match = auth.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : "";
}

function isValidUsername(u) {
  return typeof u === "string" && /^[a-zA-Z0-9_-]{3,24}$/.test(u.trim());
}

async function readJsonBody(request, maxBytes = MAX_BODY_BYTES) {
  const contentLengthHeader = request.headers.get("Content-Length");
  if (contentLengthHeader) {
    const declaredSize = Number.parseInt(contentLengthHeader, 10);
    if (Number.isSafeInteger(declaredSize) && declaredSize > maxBytes) {
      return { error: jsonResponse({ error: "Requête trop volumineuse." }, 413) };
    }
  }

  let rawBody;
  try {
    rawBody = await request.text();
  } catch {
    return { error: jsonResponse({ error: "Corps de requête illisible." }, 400) };
  }

  if (textEncoder.encode(rawBody).byteLength > maxBytes) {
    return { error: jsonResponse({ error: "Requête trop volumineuse." }, 413) };
  }

  try {
    return { data: JSON.parse(rawBody), raw: rawBody };
  } catch {
    return { error: jsonResponse({ error: "JSON invalide." }, 400) };
  }
}

function requireDbAndSecret(env) {
  if (!env?.DB) {
    return jsonResponse({ error: "Base de données D1 non configurée." }, 503);
  }
  if (!env?.AUTH_SECRET) {
    return jsonResponse({ error: "Secret d'authentification non configuré." }, 503);
  }
  return null;
}

async function handleRegister(request, env) {
  const cfgErr = requireDbAndSecret(env);
  if (cfgErr) return cfgErr;

  const { data: body, error } = await readJsonBody(request, MAX_BODY_BYTES);
  if (error) return error;

  const username = typeof body?.username === "string" ? body.username.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!isValidUsername(username)) {
    return jsonResponse(
      { error: "Nom d'utilisateur invalide (3 à 24 caractères : lettres, chiffres, _ ou -)." },
      400
    );
  }
  if (password.length < 6 || password.length > 128) {
    return jsonResponse(
      { error: "Le mot de passe doit contenir entre 6 et 128 caractères." },
      400
    );
  }

  const existing = await env.DB
    .prepare("SELECT id FROM users WHERE username = ?1")
    .bind(username)
    .first();
  if (existing) {
    return jsonResponse({ error: "Ce nom d'utilisateur est déjà pris." }, 409);
  }

  const saltHex = toHex(crypto.getRandomValues(new Uint8Array(16)));
  const passwordHash = await hashPassword(password, saltHex);

  const inserted = await env.DB
    .prepare("INSERT INTO users (username, password_hash, password_salt) VALUES (?1, ?2, ?3) RETURNING id, username")
    .bind(username, passwordHash, saltHex)
    .first();

  if (!inserted?.id) {
    return jsonResponse({ error: "Impossible de créer le compte." }, 500);
  }

  const rawProg = body?.progress || body?.state;
  const initialProgress =
    rawProg && typeof rawProg === "object" && !Array.isArray(rawProg)
      ? JSON.stringify(rawProg)
      : null;

  if (initialProgress && textEncoder.encode(initialProgress).byteLength <= MAX_PROGRESS_BYTES) {
    await env.DB
      .prepare("INSERT INTO user_progress (user_id, state_json, updated_at) VALUES (?1, ?2, datetime('now'))")
      .bind(inserted.id, initialProgress)
      .run();
  }

  const token = await signSessionToken(
    { sub: inserted.id, usr: inserted.username, exp: Date.now() + TOKEN_TTL_MS },
    env.AUTH_SECRET
  );

  return jsonResponse(
    {
      token,
      username: inserted.username,
      progress: initialProgress ? JSON.parse(initialProgress) : null,
    },
    201
  );
}

async function handleLogin(request, env) {
  const cfgErr = requireDbAndSecret(env);
  if (cfgErr) return cfgErr;

  const { data: body, error } = await readJsonBody(request, MAX_BODY_BYTES);
  if (error) return error;

  const username = typeof body?.username === "string" ? body.username.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!username || !password) {
    return jsonResponse({ error: "Nom d'utilisateur et mot de passe requis." }, 400);
  }

  const user = await env.DB
    .prepare("SELECT id, username, password_hash, password_salt FROM users WHERE username = ?1")
    .bind(username)
    .first();

  if (!user) {
    return jsonResponse({ error: "Identifiants incorrects." }, 401);
  }

  const computedHash = await hashPassword(password, user.password_salt);
  if (!timingSafeEqualHex(computedHash, user.password_hash)) {
    return jsonResponse({ error: "Identifiants incorrects." }, 401);
  }

  const progRow = await env.DB
    .prepare("SELECT state_json FROM user_progress WHERE user_id = ?1")
    .bind(user.id)
    .first();

  let progress = null;
  if (progRow?.state_json) {
    try {
      progress = JSON.parse(progRow.state_json);
    } catch {
      progress = null;
    }
  }

  const token = await signSessionToken(
    { sub: user.id, usr: user.username, exp: Date.now() + TOKEN_TTL_MS },
    env.AUTH_SECRET
  );

  return jsonResponse({ token, username: user.username, progress });
}

async function handleGetProgress(request, env) {
  const cfgErr = requireDbAndSecret(env);
  if (cfgErr) return cfgErr;

  const session = await verifySessionToken(getBearerToken(request), env.AUTH_SECRET);
  if (!session) {
    return jsonResponse({ error: "Session invalide ou expirée." }, 401);
  }

  const row = await env.DB
    .prepare("SELECT state_json, updated_at FROM user_progress WHERE user_id = ?1")
    .bind(session.sub)
    .first();

  let progress = null;
  if (row?.state_json) {
    try {
      progress = JSON.parse(row.state_json);
    } catch {
      progress = null;
    }
  }

  return jsonResponse({
    username: session.usr,
    progress,
    updatedAt: row?.updated_at || null,
  });
}

async function handlePutProgress(request, env) {
  const cfgErr = requireDbAndSecret(env);
  if (cfgErr) return cfgErr;

  const session = await verifySessionToken(getBearerToken(request), env.AUTH_SECRET);
  if (!session) {
    return jsonResponse({ error: "Session invalide ou expirée." }, 401);
  }

  const { data: body, error } = await readJsonBody(request, MAX_PROGRESS_BYTES);
  if (error) return error;

  const payload = body?.progress !== undefined ? body.progress : body?.state !== undefined ? body.state : body;
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return jsonResponse({ error: "Données de progression invalides." }, 400);
  }

  const serialized = JSON.stringify(payload);
  if (textEncoder.encode(serialized).byteLength > MAX_PROGRESS_BYTES) {
    return jsonResponse({ error: "Progression trop volumineuse." }, 413);
  }

  await env.DB
    .prepare(
      `INSERT INTO user_progress (user_id, state_json, updated_at)
       VALUES (?1, ?2, datetime('now'))
       ON CONFLICT(user_id) DO UPDATE SET
         state_json = excluded.state_json,
         updated_at = datetime('now')`
    )
    .bind(session.sub, serialized)
    .run();

  return jsonResponse({ ok: true, username: session.usr });
}

// --- Boîte à idées / Webhook Discord ---

function isValidDiscordWebhookUrl(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return (
      parsed.protocol === "https:" &&
      (parsed.hostname === "discord.com" || parsed.hostname === "discordapp.com") &&
      parsed.pathname.startsWith("/api/webhooks/")
    );
  } catch {
    return false;
  }
}

async function handleFeedback(request, env) {
  if (!isValidDiscordWebhookUrl(env?.DISCORD_WEBHOOK_URL)) {
    return jsonResponse({ error: "Webhook Discord non configuré." }, 503);
  }

  if (env.API_RATE_LIMITER && typeof env.API_RATE_LIMITER.limit === "function") {
    const ip = request.headers.get("CF-Connecting-IP") || "anonymous";
    const { success } = await env.API_RATE_LIMITER.limit({ key: `feedback:${ip}` });
    if (!success) {
      return jsonResponse(
        { error: "Trop de messages envoyés. Réessaie dans une minute." },
        429,
        { "Retry-After": "60" }
      );
    }
  }

  const { data: body, error } = await readJsonBody(request, MAX_FEEDBACK_BYTES);
  if (error) return error;

  const message = cleanText(body?.message, "", MAX_FEEDBACK_TEXT);
  if (message.length < 5) {
    return jsonResponse(
      { error: "Le message doit contenir au moins 5 caractères." },
      400
    );
  }

  const rawCategory = cleanText(body?.category, "Idée / Suggestion", 40);
  const category = FEEDBACK_CATEGORIES.has(rawCategory) ? rawCategory : "Autre";
  const author = cleanText(body?.author, "Anonyme", 30);

  const discordPayload = {
    embeds: [
      {
        title: `💡 Boîte à idées — ${category}`,
        description: message,
        color: 0x5865f2,
        fields: [
          { name: "Auteur", value: author, inline: true },
          { name: "Projet", value: "IQ Lab", inline: true },
        ],
        timestamp: new Date().toISOString(),
      },
    ],
    allowed_mentions: { parse: [] },
  };

  let discordRes;
  try {
    discordRes = await fetch(env.DISCORD_WEBHOOK_URL.trim(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(discordPayload),
      signal: AbortSignal.timeout(8_000),
    });
  } catch {
    return jsonResponse({ error: "Impossible de joindre Discord." }, 502);
  }

  if (!discordRes.ok) {
    console.error("Discord webhook HTTP error:", discordRes.status);
    return jsonResponse({ error: "Échec de l'envoi vers Discord." }, 502);
  }

  return jsonResponse({ ok: true }, 200);
}

// --- Génération d'exercices IA ---

function normalizeSqlConcept(rawConcept, solutionSql) {
  const key = String(rawConcept || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();

  if (key && Object.hasOwn(CONCEPT_MAP, key)) {
    return CONCEPT_MAP[key];
  }
  if (key) {
    for (const [rx, canonical] of SORTED_CONCEPT_ALIASES) {
      if (rx.test(key)) return canonical;
    }
  }

  const sql = String(solutionSql || "").toUpperCase();
  if (RX_DML_START.test(sql)) return "DML";
  if (RX_GROUP_BY.test(sql)) return "GROUP BY";
  if (RX_JOIN.test(sql)) return "JOIN";
  if (RX_AGG.test(sql)) return "Agrégation";
  if (RX_ORDER_BY.test(sql)) return "ORDER BY";
  if (RX_WHERE.test(sql)) return "WHERE";
  if (RX_SELECT_START.test(sql)) return "SELECT";
  return rawConcept;
}

function stripSqlStringsAndComments(sql) {
  return String(sql || "")
    .replace(RX_SQL_COMMENTS, " ")
    .replace(RX_STRINGS, " '' ");
}

function validateSqlForEngine(solution) {
  const sanitized = stripSqlStringsAndComments(solution).trim().replace(/;+\s*$/, "");
  if (!sanitized) throw new Error("Requête SQL vide.");
  if (sanitized.includes(";")) throw new Error("Une seule requête SQL est autorisée.");
  if (!RX_ALLOWED_START.test(sanitized)) throw new Error("Instruction SQL non supportée.");
  if (RX_SUBQUERY.test(sanitized)) throw new Error("Sous-requête non supportée par le moteur local.");
  if (RX_UNSUPPORTED_CLAUSES.test(sanitized)) {
    throw new Error("Clause SQL avancée non supportée par le moteur local.");
  }
  if (RX_UNSUPPORTED_JOINS.test(sanitized)) {
    throw new Error("Seules les jointures simples ou LEFT/INNER JOIN sont supportées.");
  }
  if (RX_UNSUPPORTED_FUNCS.test(sanitized)) {
    throw new Error("Fonction SQL non supportée par le moteur local.");
  }
  if (RX_WRITE_STMT.test(sanitized) && !RX_WHERE.test(sanitized)) {
    throw new Error("Les requêtes UPDATE/DELETE doivent inclure une clause WHERE.");
  }
  if (RX_HAVING.test(sanitized) && !RX_HAS_GROUP_BY.test(sanitized)) {
    throw new Error("HAVING nécessite GROUP BY.");
  }

  const tables = [];
  const tableAliases = new Map();

  const registerTable = (rawTbl, rawAlias) => {
    const tbl = rawTbl.toLowerCase();
    if (!Object.hasOwn(SCHEMA_COLUMNS, tbl)) {
      throw new Error(`Table inconnue dans la solution : ${rawTbl}`);
    }
    if (!tables.includes(tbl)) tables.push(tbl);
    tableAliases.set(tbl, tbl);
    if (rawAlias && !SQL_CLAUSE_KEYWORDS.has(rawAlias.toUpperCase())) {
      tableAliases.set(rawAlias.toLowerCase(), tbl);
    }
  };

  if (RX_SELECT_START.test(sanitized)) {
    const fromMatch = sanitized.match(RX_FROM_CLAUSE);
    if (!fromMatch) throw new Error("Clause FROM invalide.");
    registerTable(fromMatch[1], fromMatch[2] || "");

    const afterFrom = sanitized.slice(fromMatch.index + fromMatch[0].length);
    const joinMatch = afterFrom.match(RX_JOIN_CLAUSE);
    if (joinMatch) {
      registerTable(joinMatch[1], joinMatch[2] || "");
    }
  } else if (RX_INSERT_CLAUSE.test(sanitized)) {
    registerTable(sanitized.match(RX_INSERT_CLAUSE)[1], "");
  } else if (RX_UPDATE_CLAUSE.test(sanitized)) {
    registerTable(sanitized.match(RX_UPDATE_CLAUSE)[1], "");
  } else if (RX_DELETE_CLAUSE.test(sanitized)) {
    registerTable(sanitized.match(RX_DELETE_CLAUSE)[1], "");
  }

  const colAliases = new Set();
  for (const match of sanitized.matchAll(RX_COL_ALIAS)) {
    colAliases.add(match[1].toLowerCase());
  }

  for (const match of sanitized.matchAll(RX_QUALIFIED_COL)) {
    const prefix = match[1].toLowerCase();
    const col = match[2].toLowerCase();
    const targetTbl = tableAliases.get(prefix);
    if (!targetTbl) throw new Error(`Préfixe de table inconnu : ${match[1]}`);
    if (!SCHEMA_COLUMNS[targetTbl].has(col)) {
      throw new Error(`Colonne inconnue ${match[2]} pour la table ${targetTbl}.`);
    }
  }

  const withoutQualified = sanitized.replace(RX_STRIP_QUALIFIED, " ");
  for (const match of withoutQualified.matchAll(RX_IDENT)) {
    const ident = match[1];
    const lower = ident.toLowerCase();
    if (SQL_CLAUSE_KEYWORDS.has(ident.toUpperCase())) continue;
    if (tableAliases.has(lower) || colAliases.has(lower)) continue;
    if (!tables.some((t) => SCHEMA_COLUMNS[t].has(lower))) {
      throw new Error(`Identifiant ou colonne inconnue : ${ident}`);
    }
  }
}

function validateExercise(value, type, requested) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Réponse IA invalide.");
  }

  const prompt = cleanText(value.prompt, "", MAX_TEXT);
  const hint = cleanText(value.hint, "", MAX_TEXT);
  const solution = cleanText(value.solution, "", MAX_TEXT);
  if (!prompt || !hint || !solution) throw new Error("Exercice incomplet.");

  const rawDiff = cleanText(value.diff, "", 30);
  const normalizedDiff = rawDiff
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase();

  const mappedDiff = normalizedDiff
    ? Object.hasOwn(DIFFICULTY_MAP, normalizedDiff)
      ? DIFFICULTY_MAP[normalizedDiff]
      : ""
    : "";

  if (normalizedDiff && !mappedDiff) {
    throw new Error("Difficulté générée non reconnue.");
  }

  const diff = mappedDiff || (requested.diff === "Toutes" ? "Intermédiaire" : requested.diff);
  if (!ALLOWED_DIFFS.has(diff)) throw new Error("Difficulté invalide.");
  if (requested.diff !== "Toutes" && diff !== requested.diff) {
    throw new Error("La difficulté générée ne correspond pas au filtre.");
  }

  if (type === "sql") {
    const rawConcept = cleanText(value.concept, requested.concept, 60);
    const concept = normalizeSqlConcept(rawConcept, solution);
    if (!ALLOWED_SQL_CONCEPT_SET.has(concept)) {
      throw new Error(`Notion SQL invalide (${rawConcept || "vide"}).`);
    }
    if (requested.concept !== "Toutes" && concept !== requested.concept) {
      throw new Error(`Notion SQL différente du filtre (attendu: ${requested.concept}, reçu: ${concept}).`);
    }
    validateSqlForEngine(solution);
    return { concept, diff, prompt, hint, solution };
  }

  if (type === "ddl") {
    const cat = cleanText(value.cat, requested.cat === "Toutes" ? "CREATE TABLE" : requested.cat, 40);
    return { cat, diff, prompt, hint, solution };
  }

  const keywords = Array.isArray(value.keywords)
    ? value.keywords
        .filter((k) => typeof k === "string" && k.trim())
        .slice(0, 12)
        .map((k) => k.trim().slice(0, 60))
    : [];

  if (keywords.length < 2) {
    throw new Error("Il manque des critères de correction structurelle.");
  }
  return { diff, prompt, hint, solution, keywords };
}

function extractGeminiText(data) {
  const parts = data?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return "";
  let out = "";
  for (let i = 0; i < parts.length; i++) {
    const t = parts[i]?.text;
    if (typeof t === "string" && t) out += (out ? "\n" : "") + t;
  }
  return out;
}

function extractCloudflareText(data) {
  if (typeof data === "string") return data;
  if (typeof data?.response === "string") return data.response;
  if (typeof data?.output_text === "string") return data.output_text;
  if (typeof data?.choices?.[0]?.message?.content === "string") {
    return data.choices[0].message.content;
  }
  if (typeof data?.result?.response === "string") return data.result.response;
  if (Array.isArray(data?.content)) {
    return data.content
      .map((x) => (typeof x === "string" ? x : x?.text || ""))
      .filter(Boolean)
      .join("\n");
  }
  return "";
}

function parseModelJson(text) {
  const cleaned = String(text || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start < 0 || end <= start) {
      throw new Error("La réponse IA ne contient pas de JSON.");
    }
    return JSON.parse(cleaned.slice(start, end + 1));
  }
}

function buildPrompt(type, input) {
  if (type === "sql") {
    const conceptRule =
      input.concept === "Toutes"
        ? `Le champ "concept" doit être exactement l'une de ces valeurs : "SELECT", "WHERE", "ORDER BY", "Agrégation", "JOIN", "GROUP BY", "DML".`
        : `Le champ "concept" doit être exactement "${input.concept}" et la requête doit porter sur cette notion.`;

    const expertRule =
      input.diff === "Expert"
        ? "Pour le niveau Expert, combine au moins deux mécanismes compatibles (par exemple JOIN avec GROUP BY/HAVING ou agrégation, ou WHERE multi-critères avec BETWEEN/IN/LIKE/IS NOT NULL et ORDER BY)."
        : "";

    return `Tu es un enseignant expert en SQL MySQL. Génère UN exercice pédagogique inédit, exact et réalisable sur ce schéma :
- Employer(Id INT, Nom VARCHAR, Prenom VARCHAR, Age INT, Salaire FLOAT, Ville VARCHAR, Code_postal VARCHAR, Ref VARCHAR)
- Achat(id INT, client VARCHAR, tarif FLOAT, date DATE)
- Agence(Ref VARCHAR, Localite VARCHAR, Region VARCHAR)
- Utilisateur(Id INT, Nom VARCHAR, Prenom VARCHAR, Email VARCHAR, Age INT, Pays VARCHAR, Ville VARCHAR, Code_postal VARCHAR)
Exemples de valeurs exactes : Ville ('Lille', 'Nice', 'Cergy', 'Paris'), Region ('Nord-Pas-de-Calais', 'Normandie', 'Île-de-France'), Pays ('Fr'). Utilise ces valeurs exactes si tu filtres dessus.
Difficulté demandée : ${input.diff}. Notion demandée : ${input.concept}. ${conceptRule} ${expertRule} Utilise uniquement ces tables et colonnes exactes. Tu peux utiliser DISTINCT, WHERE (avec =, !=, >, <, BETWEEN, IN, LIKE, IS NOT NULL, IS NULL, AND, OR), ORDER BY ... ASC/DESC, LIMIT, COUNT, AVG, MIN, MAX, SUM, GROUP BY, HAVING sur un agrégat numérique, jointure simple (INNER JOIN, LEFT JOIN ou FROM A, B WHERE ...) sur Ref, ou DML (INSERT INTO ... VALUES, UPDATE ... SET ... WHERE, DELETE FROM ... WHERE ; n'omets jamais WHERE pour UPDATE/DELETE). N'utilise pas de sous-requêtes, pas de UNION, pas de RIGHT/FULL/CROSS JOIN, ni de fonctions scalaires de date ou de chaîne (YEAR, CONCAT, UPPER, etc.). Réponds uniquement en JSON avec les clés concept, diff, prompt, hint, solution. La solution doit être une seule requête SQL cohérente avec l'énoncé. N'ajoute aucun champ.`;
  }

  if (type === "ddl") {
    return `Tu es un enseignant expert en SQL DDL/DML MySQL. Génère UN exercice pratique de création, modification ou suppression de table (CREATE TABLE, ALTER TABLE ADD/MODIFY/DROP COLUMN, DROP TABLE, INSERT, UPDATE ou DELETE).
Catégorie demandée : ${input.cat}. Difficulté : ${input.diff}.
Réponds uniquement en JSON avec les clés cat, diff, prompt, hint, solution.`;
  }

  return `Tu es un enseignant de programmation. Domaine : ${input.domain}. Niveau : ${input.diff}. Crée un exercice concret, réalisable dans le langage indiqué, avec une consigne sans ambiguïté et une solution correcte. Réponds uniquement en JSON avec les clés diff, prompt, hint, solution, keywords. keywords est un tableau de 2 à 12 mots-clés ou expressions exactes de code que le correcteur structurel peut rechercher. Ne promets pas une exécution réelle du code.`;
}

async function callGemini(env, prompt) {
  if (!env.GEMINI_API_KEY) throw new Error("Gemini non configuré.");
  const model = env.GEMINI_MODEL || GEMINI_MODEL_DEFAULT;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": env.GEMINI_API_KEY,
    },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json", temperature: 0.65 },
    }),
    signal: AbortSignal.timeout(AI_TIMEOUT_MS),
  });

  if (!response.ok) throw new Error(`Gemini HTTP ${response.status}`);
  return parseModelJson(extractGeminiText(await response.json()));
}

async function callWorkersAI(env, prompt) {
  if (!env.AI || typeof env.AI.run !== "function") {
    throw new Error("Workers AI non configuré.");
  }
  const model = env.AI_MODEL || AI_MODEL_DEFAULT;
  let timerId;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => reject(new Error("Délai d'attente Workers AI dépassé.")), AI_TIMEOUT_MS);
  });

  let result;
  try {
    result = await Promise.race([
      env.AI.run(model, {
        messages: [
          {
            role: "system",
            content:
              "Tu es un générateur d'exercices pédagogiques. Retourne exclusivement un objet JSON valide, sans Markdown ni commentaire.",
          },
          { role: "user", content: prompt },
        ],
        max_tokens: 1200,
        temperature: 0.5,
      }),
      timeoutPromise,
    ]);
  } finally {
    clearTimeout(timerId);
  }

  try {
    return parseModelJson(extractCloudflareText(result));
  } catch {
    throw new Error("Réponse Workers AI invalide ou inexploitable.");
  }
}

async function handleGenerate(request, env) {
  if (env.API_RATE_LIMITER && typeof env.API_RATE_LIMITER.limit === "function") {
    const ip = request.headers.get("CF-Connecting-IP") || "anonymous";
    const { success } = await env.API_RATE_LIMITER.limit({ key: ip });
    if (!success) {
      return jsonResponse(
        { error: "Trop de demandes. Réessaie dans une minute." },
        429,
        { "Retry-After": "60" }
      );
    }
  }

  const { data: body, error } = await readJsonBody(request, MAX_BODY_BYTES);
  if (error) return error;

  const type = body?.type;
  if (type !== "sql" && type !== "code" && type !== "ddl") {
    return jsonResponse({ error: "Type d'exercice inconnu." }, 400);
  }

  const mode = cleanText(body.mode, "hybrid", 20).toLowerCase();
  if (!ALLOWED_GENERATION_MODES.has(mode)) {
    return jsonResponse({ error: "Mode de génération invalide." }, 400);
  }

  const diff = cleanText(body.diff, "Intermédiaire", 30);
  if (!ALLOWED_REQUEST_DIFFS.has(diff)) {
    return jsonResponse({ error: "Difficulté invalide." }, 400);
  }

  const input = { diff };
  if (type === "sql") {
    input.concept = cleanText(body.concept, "Toutes", 40);
    if (input.concept !== "Toutes" && !ALLOWED_SQL_CONCEPT_SET.has(input.concept)) {
      return jsonResponse({ error: "Notion SQL invalide." }, 400);
    }
  } else if (type === "ddl") {
    input.cat = cleanText(body.cat, "Toutes", 40);
  } else {
    const domainKey = cleanText(body.domain, "CPP", 20).toUpperCase();
    if (!Object.hasOwn(CODE_DOMAINS, domainKey)) {
      return jsonResponse({ error: "Domaine invalide." }, 400);
    }
    input.domain = CODE_DOMAINS[domainKey];
  }

  const prompt = buildPrompt(type, input);
  const failures = [];

  if (env.GEMINI_API_KEY) {
    try {
      const exercise = validateExercise(await callGemini(env, prompt), type, input);
      return jsonResponse({ exercise, provider: "gemini" });
    } catch (error) {
      failures.push(`Gemini: ${error?.message || "erreur"}`);
    }
  } else if (mode === "gemini") {
    return jsonResponse({ error: "Gemini n'est pas configuré sur le Worker." }, 503);
  }

  if (mode === "hybrid" && env.AI) {
    try {
      const exercise = validateExercise(await callWorkersAI(env, prompt), type, input);
      return jsonResponse({ exercise, provider: "cloudflare" });
    } catch (error) {
      failures.push(`Workers AI: ${error?.message || "erreur"}`);
    }
  }

  if (failures.length) {
    console.error("IQ Lab generate failed:", failures.join(" | "));
  }
  return jsonResponse(
    {
      error:
        mode === "gemini"
          ? "Gemini n'a pas pu générer un exercice valide."
          : "Aucun fournisseur IA n'a pu générer un exercice valide.",
    },
    503
  );
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    const corsHeaders = buildCorsHeaders(origin, env);
    const url = new URL(request.url);

    // Servir les fichiers statiques (HTML, JS, CSS, etc.) si la route n'est pas /api/*
    if (!url.pathname.startsWith("/api")) {
      return serveStaticAsset(request, env, url);
    }

    if (origin && !getAllowedOriginSet(env).has(origin)) {
      return jsonResponse({ error: "Origine non autorisée." }, 403, corsHeaders);
    }

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    let response;

    if (url.pathname === "/api/health" && request.method === "GET") {
      response = jsonResponse({
        status: "ok",
        providers: {
          gemini: Boolean(env.GEMINI_API_KEY),
          cloudflare: Boolean(env.AI),
        },
        db: Boolean(env.DB),
        fallback: "local",
      });
    } else if (url.pathname === "/api/generate" && request.method === "POST") {
      response = await handleGenerate(request, env);
    } else if (url.pathname === "/api/auth/register" && request.method === "POST") {
      response = await handleRegister(request, env);
    } else if (url.pathname === "/api/auth/login" && request.method === "POST") {
      response = await handleLogin(request, env);
    } else if (url.pathname === "/api/progress" && request.method === "GET") {
      response = await handleGetProgress(request, env);
    } else if (url.pathname === "/api/progress" && request.method === "PUT") {
      response = await handlePutProgress(request, env);
    } else if (url.pathname === "/api/feedback" && request.method === "POST") {
      response = await handleFeedback(request, env);
    } else {
      response = jsonResponse({ error: "Route introuvable." }, 404);
    }

    const merged = new Headers(response.headers);
    for (const [key, value] of corsHeaders) {
      merged.set(key, value);
    }
    return new Response(response.body, { status: response.status, headers: merged });
  },
};
