const DEFAULT_ORIGINS = [
  "https://arpus404.github.io",
  "http://localhost:8000",
  "http://127.0.0.1:8000",
  "http://localhost:5500",
  "http://127.0.0.1:5500"
];
const MAX_BODY_BYTES = 12_000;
const MAX_TEXT = 2_500;
const AI_MODEL_DEFAULT = "@cf/google/gemma-4-26b-a4b-it";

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
  "JOINTURE": "JOIN",
  "JOINTURES": "JOIN",
  "GROUP BY": "GROUP BY",
  "GROUP_BY": "GROUP BY",
  "GROUPBY": "GROUP BY",
  "REGROUPEMENT": "GROUP BY",
  "DML": "DML",
  "INSERT": "DML",
  "INSERT INTO": "DML",
  "UPDATE": "DML",
  "DELETE": "DML",
  "DELETE FROM": "DML",
  "MODIFICATION": "DML"
};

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

  // Recherche par mot-clé inclus (ex: "SQL SELECT", "Clause WHERE", "Agrégation COUNT")
  for (const [alias, canonical] of Object.entries(CONCEPT_MAP)) {
    if (key.includes(alias)) return canonical;
  }

  // Déduction de secours directement depuis la requête SQL générée
  const sql = String(solutionSql || "").toUpperCase();
  if (/^\s*(INSERT|UPDATE|DELETE)\b/.test(sql)) return "DML";
  if (/\bGROUP\s+BY\b/.test(sql)) return "GROUP BY";
  if (/\bJOIN\b/.test(sql)) return "JOIN";
  if (/\b(COUNT|AVG|MIN|MAX|SUM)\s*\(/.test(sql)) return "Agrégation";
  if (/\bORDER\s+BY\b/.test(sql)) return "ORDER BY";
  if (/\bWHERE\b/.test(sql)) return "WHERE";
  if (/^\s*SELECT\b/.test(sql)) return "SELECT";

  return rawConcept;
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
    "DIFFICILE": "Expert",
    "EXPERT": "Expert"
  };

  const normalizedDiff = rawDiff
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase();

  const generatedDiff = difficultyMap[normalizedDiff] || "Intermédiaire";
  const diff = requested.diff === "Toutes" ? generatedDiff : requested.diff;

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
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("La réponse IA ne contient pas de JSON.");
  return JSON.parse(cleaned.slice(start, end + 1));
}

function buildPrompt(type, input) {
  if (type === "sql") {
    const conceptRule = input.concept === "Toutes"
      ? `Le champ "concept" doit être exactement l'une de ces valeurs : "SELECT", "WHERE", "ORDER BY", "Agrégation", "JOIN", "GROUP BY", "DML".`
      : `Le champ "concept" doit être exactement "${input.concept}" et la requête doit porter sur cette notion.`;

    return `Tu es un enseignant expert en SQL MySQL. Génère UN exercice pédagogique inédit, exact et réalisable sur ce schéma : capteurs(num_Capteur INT, nom_Capteur VARCHAR, emplacement VARCHAR), mesure(id_mesure INT, num_Capteur INT, num_Mesure INT, date_Mesure DATETIME, val_Mesure FLOAT), mesurandes(num_Mesure INT, lib_Mesure VARCHAR, unite_Mesurandes VARCHAR). Difficulté demandée : ${input.diff}. Notion demandée : ${input.concept}. ${conceptRule} Utilise uniquement ces tables et colonnes. IMPORTANT : respecte le moteur SQL pédagogique IQ Lab : SELECT avec une seule table ou une seule jointure simple JOIN ... ON, WHERE, DISTINCT, GROUP BY sur une colonne, ORDER BY et LIMIT. Agrégats autorisés : COUNT, AVG, MIN, MAX, SUM. Pas d'alias, sous-requêtes, CTE, UNION, HAVING, fonctions de fenêtre ni jointures multiples. Pour DML, utilise uniquement INSERT INTO ... VALUES, UPDATE ... SET ... WHERE ou DELETE FROM ... WHERE ; n'omets jamais WHERE pour UPDATE/DELETE. Réponds uniquement en JSON avec les clés concept, diff, prompt, hint, solution. La solution doit être une seule requête SQL compatible avec ces limites et cohérente avec l'énoncé. N'ajoute aucun champ.`;
  }
  return `Tu es un enseignant de programmation. Domaine : ${input.domain}. Niveau : ${input.diff}. Crée un exercice concret, réalisable dans le langage indiqué, avec une consigne sans ambiguïté et une solution correcte. Réponds uniquement en JSON avec les clés diff, prompt, hint, solution, keywords. keywords est un tableau de 2 à 12 mots-clés ou expressions que le correcteur structurel peut rechercher. Ne promets pas une exécution réelle du code.`;
}

async function callGemini(env, prompt) {
  if (!env.GEMINI_API_KEY) throw new Error("Gemini non configuré.");
  const model = env.GEMINI_MODEL || "gemini-2.5-flash";
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json", temperature: 0.65 }
    }),
    signal: AbortSignal.timeout(18_000)
  });
  if (!response.ok) throw new Error(`Gemini HTTP ${response.status}`);
  return parseModelJson(extractGeminiText(await response.json()));
}

async function callWorkersAI(env, prompt) {
  if (!env.AI || typeof env.AI.run !== "function") {
    throw new Error("Workers AI non configuré.");
  }

  const model = env.AI_MODEL || AI_MODEL_DEFAULT;

  const result = await env.AI.run(model, {
    messages: [
      {
        role: "system",
        content: "Tu es un générateur d'exercices pédagogiques. Retourne exclusivement un objet JSON valide, sans Markdown ni commentaire."
      },
      { role: "user", content: prompt }
    ],
    max_tokens: 1200,
    temperature: 0.5
  });

  const text = extractCloudflareText(result);

  try {
    return parseModelJson(text);
  } catch (error) {
    throw new Error(
      `Réponse Cloudflare inexploitable. Choix : ${JSON.stringify(result?.choices?.[0] || null).slice(0, 1500)}`
    );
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
  return json({ error: "Aucun fournisseur IA n'a pu générer un exercice valide.", details: failures }, 503);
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
