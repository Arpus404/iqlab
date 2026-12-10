const DEFAULT_ORIGINS = [
  "https://arpus404.github.io",
  "http://localhost:8000",
  "http://127.0.0.1:8000",
  "http://localhost:5500",
  "http://127.0.0.1:5500"
];
const MAX_BODY_BYTES = 12_000;
const MAX_TEXT = 2_500;
const AI_MODEL_DEFAULT = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const GEMINI_MODEL_DEFAULT = "gemini-3.5-flash-lite";
const AI_TIMEOUT_MS = 18_000;

const SCHEMA_COLUMNS = {
  employer: new Set(["id", "nom", "prenom", "age", "salaire", "ville", "code_postal", "ref"]),
  achat: new Set(["id", "client", "tarif", "date"]),
  agence: new Set(["ref", "localite", "region"]),
  utilisateur: new Set(["id", "nom", "prenom", "email", "age", "pays", "ville", "code_postal"])
};

const ALLOWED_SQL_CONCEPTS = [
  "SELECT",
  "WHERE",
  "ORDER BY",
  "Agrégation",
  "JOIN",
  "GROUP BY",
  "DML"
];

const CONCEPT_MAP = {
  "SELECT": "SELECT",
  "DISTINCT": "SELECT",
  "WHERE": "WHERE",
  "FILTRE": "WHERE",
  "FILTRES": "WHERE",
  "BETWEEN": "WHERE",
  "IN": "WHERE",
  "LIKE": "WHERE",
  "IS NOT NULL": "WHERE",
  "IS NULL": "WHERE",
  "ORDER BY": "ORDER BY",
  "ORDER_BY": "ORDER BY",
  "ORDERBY": "ORDER BY",
  "TRI": "ORDER BY",
  "LIMIT": "ORDER BY",
  "AGGREGATION": "Agrégation",
  "AGGREGATE": "Agrégation",
  "AGREGATION": "Agrégation",
  "FONCTIONS D'AGREGATION": "Agrégation",
  "COUNT": "Agrégation",
  "AVG": "Agrégation",
  "MIN": "Agrégation",
  "MAX": "Agrégation",
  "SUM": "Agrégation",
  "JOIN": "JOIN",
  "INNER JOIN": "JOIN",
  "LEFT JOIN": "JOIN",
  "RIGHT JOIN": "JOIN",
  "OUTER JOIN": "JOIN",
  "CROSS JOIN": "JOIN",
  "NATURAL JOIN": "JOIN",
  "JOINTURE": "JOIN",
  "JOINTURES": "JOIN",
  "GROUP BY": "GROUP BY",
  "GROUP_BY": "GROUP BY",
  "GROUPBY": "GROUP BY",
  "HAVING": "GROUP BY",
  "REGROUPEMENT": "GROUP BY",
  "DML": "DML",
  "INSERT": "DML",
  "INSERT INTO": "DML",
  "UPDATE": "DML",
  "DELETE": "DML",
  "DELETE FROM": "DML",
  "MODIFICATION": "DML"
};

const SORTED_CONCEPT_ALIASES = Object.entries(CONCEPT_MAP)
  .sort((a, b) => b[0].length - a[0].length)
  .map(([alias, canonical]) => [new RegExp(`\\b${alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`), canonical]);

function allowedOrigins(env) {
  const configured = String(env.ALLOWED_ORIGINS || "").split(",").map(v => v.trim()).filter(Boolean);
  return configured.length ? configured : DEFAULT_ORIGINS;
}

function corsHeaders(origin, env) {
  const headers = new Headers({
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  });
  if (origin && allowedOrigins(env).includes(origin)) headers.set("Access-Control-Allow-Origin", origin);
  return headers;
}

function json(data, status, headers) {
  const out = new Headers(headers || {});
  out.set("Content-Type", "application/json; charset=utf-8");
  out.set("Cache-Control", "no-store");
  out.set("X-Content-Type-Options", "nosniff");
  return new Response(JSON.stringify(data), { status: status || 200, headers: out });
}

function cleanText(value, fallback, max = 120) {
  if (typeof value !== "string") return fallback;
  const text = value.trim().replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, max);
  return text || fallback;
}

function normalizeSqlConcept(rawConcept, solutionSql) {
  const key = String(rawConcept || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();

  if (CONCEPT_MAP[key]) return CONCEPT_MAP[key];

  for (const [rx, canonical] of SORTED_CONCEPT_ALIASES) {
    if (rx.test(key)) return canonical;
  }

  const sql = String(solutionSql || "").toUpperCase();
  if (/^\s*(INSERT|UPDATE|DELETE)\b/.test(sql)) return "DML";
  if (/\b(GROUP\s+BY|HAVING)\b/.test(sql)) return "GROUP BY";
  if (/\bJOIN\b/.test(sql)) return "JOIN";
  if (/\b(COUNT|AVG|MIN|MAX|SUM)\s*\(/.test(sql)) return "Agrégation";
  if (/\bORDER\s+BY\b/.test(sql)) return "ORDER BY";
  if (/\bWHERE\b/.test(sql)) return "WHERE";
  if (/^\s*SELECT\b/.test(sql)) return "SELECT";

  return rawConcept;
}

const SQL_CLAUSE_KEYWORDS = new Set([
  "SELECT", "DISTINCT", "FROM", "WHERE", "AND", "OR", "NOT", "BETWEEN", "IN", "LIKE",
  "IS", "NULL", "TRUE", "FALSE", "ORDER", "BY", "ASC", "DESC", "LIMIT", "GROUP", "HAVING",
  "INNER", "LEFT", "JOIN", "ON", "AS", "COUNT", "AVG", "MIN", "MAX", "SUM",
  "INSERT", "INTO", "VALUES", "UPDATE", "SET", "DELETE"
]);

function stripSqlStrings(sql) {
  return String(sql || "").replace(/'(?:\\.|''|[^'])*'|"(?:\\.|""|[^"])*"/g, " '' ");
}

function validateSqlForEngine(solution) {
  const withoutStrings = stripSqlStrings(solution).trim().replace(/;+\s*$/, "");
  if (!withoutStrings) throw new Error("Requête SQL vide.");
  if (withoutStrings.includes(";")) throw new Error("Une seule requête SQL est autorisée.");
  if (!/^(SELECT|INSERT\s+INTO|UPDATE|DELETE\s+FROM)\b/i.test(withoutStrings)) {
    throw new Error("Instruction SQL non supportée.");
  }
  if (/\(\s*SELECT\b/i.test(withoutStrings)) throw new Error("Sous-requête non supportée par le moteur local.");
  if (/\b(UNION|INTERSECT|EXCEPT|WITH|CASE|OVER)\b/i.test(withoutStrings)) {
    throw new Error("Clause SQL avancée non supportée par le moteur local.");
  }
  if (/\b(RIGHT|FULL|CROSS|NATURAL)\s+(?:OUTER\s+)?JOIN\b/i.test(withoutStrings)) {
    throw new Error("Seules les jointures simples ou LEFT/INNER JOIN sont supportées.");
  }
  if (/\b(YEAR|MONTH|DAY|NOW|CURDATE|DATE_FORMAT|CONCAT|UPPER|LOWER|LENGTH|SUBSTRING|SUBSTR|ROUND|COALESCE|IFNULL|IF)\s*\(/i.test(withoutStrings)) {
    throw new Error("Fonction SQL non supportée par le moteur local.");
  }
  if (/^\s*(UPDATE|DELETE)\b/i.test(withoutStrings) && !/\bWHERE\b/i.test(withoutStrings)) {
    throw new Error("Les requêtes UPDATE/DELETE doivent inclure une clause WHERE.");
  }
  if (/\bHAVING\b/i.test(withoutStrings) && !/\bGROUP\s+BY\b/i.test(withoutStrings)) {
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

  if (/^SELECT\b/i.test(withoutStrings)) {
    const aliasRx = "(?:\\s+(?:AS\\s+)?(?!(?:WHERE|GROUP|HAVING|ORDER|LIMIT|INNER|LEFT|RIGHT|FULL|CROSS|JOIN|ON|SET)\\b)([a-zA-Z_][a-zA-Z0-9_]*))?";
    const fromMatch = withoutStrings.match(new RegExp(`\\bFROM\\s+([a-zA-Z_][a-zA-Z0-9_]*)${aliasRx}`, "i"));
    if (!fromMatch) throw new Error("Clause FROM invalide.");
    registerTable(fromMatch[1], fromMatch[2] || "");

    const afterFrom = withoutStrings.slice(fromMatch.index + fromMatch[0].length);
    const joinMatch = afterFrom.match(new RegExp(`^(?:\\s*,\\s*|\\s+(?:(?:INNER|LEFT)(?:\\s+OUTER)?\\s+)?JOIN\\s+)([a-zA-Z_][a-zA-Z0-9_]*)${aliasRx}`, "i"));
    if (joinMatch) {
      registerTable(joinMatch[1], joinMatch[2] || "");
    }
  } else if (/^INSERT\s+INTO\b/i.test(withoutStrings)) {
    const m = withoutStrings.match(/^INSERT\s+INTO\s+([a-zA-Z_][a-zA-Z0-9_]*)/i);
    if (!m) throw new Error("Clause INSERT INTO invalide.");
    registerTable(m[1], "");
  } else if (/^UPDATE\b/i.test(withoutStrings)) {
    const m = withoutStrings.match(/^UPDATE\s+([a-zA-Z_][a-zA-Z0-9_]*)/i);
    if (!m) throw new Error("Clause UPDATE invalide.");
    registerTable(m[1], "");
  } else if (/^DELETE\s+FROM\b/i.test(withoutStrings)) {
    const m = withoutStrings.match(/^DELETE\s+FROM\s+([a-zA-Z_][a-zA-Z0-9_]*)/i);
    if (!m) throw new Error("Clause DELETE FROM invalide.");
    registerTable(m[1], "");
  }

  const colAliases = new Set();
  for (const m of withoutStrings.matchAll(/\bAS\s+([a-zA-Z_][a-zA-Z0-9_]*)/gi)) {
    colAliases.add(m[1].toLowerCase());
  }

  for (const m of withoutStrings.matchAll(/\b([a-zA-Z_][a-zA-Z0-9_]*)\.([a-zA-Z_][a-zA-Z0-9_]*)\b/g)) {
    const prefix = m[1].toLowerCase();
    const col = m[2].toLowerCase();
    const targetTbl = tableAliases.get(prefix);
    if (!targetTbl) throw new Error(`Préfixe de table inconnu : ${m[1]}`);
    if (!SCHEMA_COLUMNS[targetTbl].has(col)) {
      throw new Error(`Colonne inconnue ${m[2]} pour la table ${targetTbl}.`);
    }
  }

  const withoutQualified = withoutStrings.replace(/\b[a-zA-Z_][a-zA-Z0-9_]*\.[a-zA-Z_][a-zA-Z0-9_]*\b/g, " ");
  for (const m of withoutQualified.matchAll(/\b([a-zA-Z_][a-zA-Z0-9_]*)\b/g)) {
    const ident = m[1];
    const lower = ident.toLowerCase();
    if (SQL_CLAUSE_KEYWORDS.has(ident.toUpperCase())) continue;
    if (tableAliases.has(lower) || colAliases.has(lower)) continue;
    if (!tables.some(t => SCHEMA_COLUMNS[t].has(lower))) {
      throw new Error(`Identifiant ou colonne inconnue : ${ident}`);
    }
  }
}

function validateExercise(value, type, requested) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Réponse IA invalide.");
  const prompt = cleanText(value.prompt, "", MAX_TEXT);
  const hint = cleanText(value.hint, "", MAX_TEXT);
  const solution = cleanText(value.solution, "", MAX_TEXT);
  const rawDiff = cleanText(value.diff, "", 30);

  const difficultyMap = {
    "BEGINNER": "Débutant",
    "EASY": "Débutant",
    "DEBUTANT": "Débutant",
    "MEDIUM": "Intermédiaire",
    "INTERMEDIATE": "Intermédiaire",
    "MOYEN": "Intermédiaire",
    "HARD": "Expert",
    "ADVANCED": "Expert",
    "AVANCE": "Expert",
    "DIFFICILE": "Expert",
    "EXPERT": "Expert"
  };

  const normalizedDiff = rawDiff
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase();

  const mappedDiff = normalizedDiff ? difficultyMap[normalizedDiff] : "";
  if (normalizedDiff && !mappedDiff) throw new Error("Difficulté générée non reconnue.");
  const diff = mappedDiff || (requested.diff === "Toutes" ? "Intermédiaire" : requested.diff);

  if (!prompt || !hint || !solution) throw new Error("Exercice incomplet.");
  if (!["Débutant", "Intermédiaire", "Expert"].includes(diff)) throw new Error("Difficulté invalide.");
  if (requested.diff !== "Toutes" && diff !== requested.diff) throw new Error("La difficulté générée ne correspond pas au filtre.");

  if (type === "sql") {
    const rawConcept = cleanText(value.concept, requested.concept, 60);
    const concept = normalizeSqlConcept(rawConcept, solution);

    if (!ALLOWED_SQL_CONCEPTS.includes(concept)) {
      throw new Error(`Notion SQL invalide (${rawConcept || "vide"}).`);
    }
    if (requested.concept !== "Toutes" && concept !== requested.concept) {
      throw new Error(`Notion SQL différente du filtre (attendu: ${requested.concept}, reçu: ${concept}).`);
    }
    validateSqlForEngine(solution);
    return { concept, diff, prompt, hint, solution };
  }

  const keywords = Array.isArray(value.keywords)
    ? value.keywords.filter(k => typeof k === "string" && k.trim()).slice(0, 12).map(k => k.trim().slice(0, 60))
    : [];
  if (keywords.length < 2) throw new Error("Il manque des critères de correction structurelle.");
  return { diff, prompt, hint, solution, keywords };
}

function extractGeminiText(data) {
  return data?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("\n") || "";
}

function extractCloudflareText(data) {
  if (typeof data === "string") return data;
  if (typeof data?.response === "string") return data.response;
  if (typeof data?.output_text === "string") return data.output_text;
  if (typeof data?.choices?.[0]?.message?.content === "string") return data.choices[0].message.content;
  if (typeof data?.result?.response === "string") return data.result.response;
  if (Array.isArray(data?.content)) {
    return data.content
      .map(x => typeof x === "string" ? x : x.text || "")
      .join("\n");
  }
  return "";
}

function parseModelJson(text) {
  const cleaned = String(text || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start < 0 || end <= start) throw new Error("La réponse IA ne contient pas de JSON.");
    return JSON.parse(cleaned.slice(start, end + 1));
  }
}

function buildPrompt(type, input) {
  if (type === "sql") {
    const conceptRule = input.concept === "Toutes"
      ? `Le champ "concept" doit être exactement l'une de ces valeurs : "SELECT", "WHERE", "ORDER BY", "Agrégation", "JOIN", "GROUP BY", "DML".`
      : `Le champ "concept" doit être exactement "${input.concept}" et la requête doit porter sur cette notion.`;

    return `Tu es un enseignant expert en SQL MySQL. Génère UN exercice pédagogique inédit, exact et réalisable sur ce schéma :
- Employer(Id INT, Nom VARCHAR, Prenom VARCHAR, Age INT, Salaire FLOAT, Ville VARCHAR, Code_postal VARCHAR, Ref VARCHAR)
- Achat(id INT, client VARCHAR, tarif FLOAT, date DATE)
- Agence(Ref VARCHAR, Localite VARCHAR, Region VARCHAR)
- Utilisateur(Id INT, Nom VARCHAR, Prenom VARCHAR, Email VARCHAR, Age INT, Pays VARCHAR, Ville VARCHAR, Code_postal VARCHAR)
Difficulté demandée : ${input.diff}. Notion demandée : ${input.concept}. ${conceptRule} Utilise uniquement ces tables et colonnes exactes. Tu peux utiliser DISTINCT, WHERE (avec =, !=, >, <, BETWEEN, IN, LIKE, IS NOT NULL, IS NULL, AND, OR), ORDER BY ... ASC/DESC, LIMIT, COUNT, AVG, MIN, MAX, SUM, GROUP BY, HAVING sur un agrégat numérique, jointure simple (INNER JOIN, LEFT JOIN ou FROM A, B WHERE ...) sur Ref, ou DML (INSERT INTO ... VALUES, UPDATE ... SET ... WHERE, DELETE FROM ... WHERE ; n'omets jamais WHERE pour UPDATE/DELETE). N'utilise pas de sous-requêtes, pas de UNION, pas de RIGHT/FULL/CROSS JOIN, ni de fonctions scalaires de date ou de chaîne (YEAR, CONCAT, UPPER, etc.). Réponds uniquement en JSON avec les clés concept, diff, prompt, hint, solution. La solution doit être une seule requête SQL cohérente avec l'énoncé. N'ajoute aucun champ.`;
  }
  return `Tu es un enseignant de programmation. Domaine : ${input.domain}. Niveau : ${input.diff}. Crée un exercice concret, réalisable dans le langage indiqué, avec une consigne sans ambiguïté et une solution correcte. Réponds uniquement en JSON avec les clés diff, prompt, hint, solution, keywords. keywords est un tableau de 2 à 12 mots-clés ou expressions exactes de code que le correcteur structurel peut rechercher. Ne promets pas une exécution réelle du code.`;
}

async function callGemini(env, prompt) {
  if (!env.GEMINI_API_KEY) throw new Error("Gemini non configuré.");
  const model = env.GEMINI_MODEL || GEMINI_MODEL_DEFAULT;
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json", temperature: 0.65 }
    }),
    signal: AbortSignal.timeout(AI_TIMEOUT_MS)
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
            content: "Tu es un générateur d'exercices pédagogiques. Retourne exclusivement un objet JSON valide, sans Markdown ni commentaire."
          },
          { role: "user", content: prompt }
        ],
        max_tokens: 1200,
        temperature: 0.5
      }),
      timeoutPromise
    ]);
  } finally {
    clearTimeout(timerId);
  }

  const text = extractCloudflareText(result);
  try {
    return parseModelJson(text);
  } catch {
    throw new Error("Réponse Workers AI invalide ou inexploitable.");
  }
}

async function generate(request, env) {
  if (env.API_RATE_LIMITER && typeof env.API_RATE_LIMITER.limit === "function") {
    const ip = request.headers.get("CF-Connecting-IP") || "anonymous";
    const { success } = await env.API_RATE_LIMITER.limit({ key: ip });
    if (!success) return json({ error: "Trop de demandes. Réessaie dans une minute." }, 429, { "Retry-After": "60" });
  }
  let rawBody;
  try { rawBody = await request.text(); } catch { return json({ error: "Corps de requête illisible." }, 400); }
  if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) return json({ error: "Requête trop volumineuse." }, 413);
  let body;
  try { body = JSON.parse(rawBody); } catch { return json({ error: "JSON invalide." }, 400); }
  const type = body?.type;
  if (type !== "sql" && type !== "code") return json({ error: "Type d'exercice inconnu." }, 400);
  const diff = cleanText(body.diff, "Intermédiaire", 30);
  if (!(["Toutes", "Débutant", "Intermédiaire", "Expert"].includes(diff))) return json({ error: "Difficulté invalide." }, 400);
  const input = { diff };
  if (type === "sql") {
    input.concept = cleanText(body.concept, "Toutes", 40);
    if (!(["Toutes", ...ALLOWED_SQL_CONCEPTS].includes(input.concept))) return json({ error: "Notion SQL invalide." }, 400);
  } else {
    const domains = { CPP: "C++ POO", MICROPYTHON: "MicroPython sur ESP32", PYTHON: "Python", WEB: "HTML CSS JavaScript", PHPAJAX: "PHP et AJAX", FLASK: "Flask Python" };
    const domainKey = cleanText(body.domain, "CPP", 20).toUpperCase();
    if (!Object.hasOwn(domains, domainKey)) return json({ error: "Domaine invalide." }, 400);
    input.domain = domains[domainKey];
  }
  const prompt = buildPrompt(type, input);
  const failures = [];
  if (env.GEMINI_API_KEY) {
    try {
      const exercise = validateExercise(await callGemini(env, prompt), type, input);
      return json({ exercise, provider: "gemini" });
    } catch (error) { failures.push(`Gemini: ${error.message}`); }
  }
  if (env.AI) {
    try {
      const exercise = validateExercise(await callWorkersAI(env, prompt), type, input);
      return json({ exercise, provider: "cloudflare" });
    } catch (error) { failures.push(`Workers AI: ${error.message}`); }
  }
  if (failures.length) console.error("IQ Lab generate failed:", failures.join(" | "));
  return json({ error: "Aucun fournisseur IA n'a pu générer un exercice valide." }, 503);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    const headers = corsHeaders(origin, env);
    if (origin && !allowedOrigins(env).includes(origin)) return json({ error: "Origine non autorisée." }, 403, headers);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    const url = new URL(request.url);
    if (url.pathname === "/api/health" && request.method === "GET") {
      return json({
        status: "ok",
        providers: { gemini: Boolean(env.GEMINI_API_KEY), cloudflare: Boolean(env.AI) },
        fallback: "local"
      }, 200, headers);
    }
    if (url.pathname === "/api/generate" && request.method === "POST") {
      const response = await generate(request, env);
      const merged = new Headers(response.headers);
      for (const [key, value] of headers) merged.set(key, value);
      return new Response(response.body, { status: response.status, headers: merged });
    }
    return json({ error: "Route introuvable." }, 404, headers);
  }
};
