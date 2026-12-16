import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import worker from '../worker/src/index.js';
import {
  cloneDefaultDbRows,
  evalSelect,
  evalDML,
  sameSelectResult,
  sameDmlResult,
  normSQL
} from '../js/sql-engine.js';

const root = process.cwd();
const html = readFileSync(resolve(root, 'index.html'), 'utf8');
const js = readFileSync(resolve(root, 'js/app.js'), 'utf8');
const engineSource = readFileSync(resolve(root, 'js/sql-engine.js'), 'utf8');
const css = readFileSync(resolve(root, 'css/styles.css'), 'utf8');
const workerSource = readFileSync(resolve(root, 'worker/src/index.js'), 'utf8');

// 1. Contrôles statiques & sécurité frontend
assert.ok(html.includes('href="css/styles.css"'), 'CSS reference missing');
assert.ok(html.includes('src="js/app.js"'), 'JS reference missing');
assert.ok(existsSync(resolve(root, 'js/sql-engine.js')), 'SQL engine module missing');
assert.ok(existsSync(resolve(root, 'worker/src/index.js')), 'Worker entrypoint missing');
assert.ok(css.trim().length > 1000, 'CSS unexpectedly empty');
assert.ok(js.includes('function handleValidateSql()'), 'SQL validator missing');
assert.ok(engineSource.includes('export function evalSelect('), 'SQL evaluator missing');
assert.ok(js.includes('https://iqlab.arpus.workers.dev/api/generate') || js.includes('AI_API_BASE'), 'Worker API integration missing');
assert.ok(!js.includes('sessionStorage.getItem(ST_API)'), 'Browser API key storage remains');
assert.ok(!js.includes('x-goog-api-key'), 'Gemini key header must stay server-side');
assert.ok(!js.includes('generativelanguage.googleapis.com'), 'Browser must not call Gemini directly');
assert.ok(html.includes('connect-src \'self\' https://iqlab.arpus.workers.dev'), 'CSP must allow only the Worker API');
assert.ok(!/<script\b(?![^>]*\bsrc=)[^>]*>/i.test(html), 'Inline script remains in HTML');
assert.ok(!/script-src[^;]*unsafe-inline/i.test(html), 'Inline script CSP permission should not be needed');
assert.ok(!html.includes('iot_capteurs') && !html.includes('FROM capteurs'), 'Legacy IoT schema label remains in index.html');
assert.ok(!engineSource.includes('num_Capteur') && !engineSource.includes('val_Mesure'), 'Legacy columns remain in sql-engine.js');
assert.ok(!existsSync(resolve(root, 'js/sql-course-data.js')), 'Unused sql-course-data.js should be removed');
assert.ok(workerSource.includes('GEMINI_API_KEY'), 'Gemini secret integration missing');
assert.ok(workerSource.includes('env.AI.run'), 'Workers AI integration missing');

for (const file of ['js/app.js', 'js/sql-engine.js', 'worker/src/index.js']) {
  const check = spawnSync(process.execPath, ['--check', file], { cwd: root, encoding: 'utf8' });
  assert.equal(check.status, 0, check.stderr || `${file} syntax check failed`);
}

// 2. Contrôles Worker (CORS, validation, normalisation, sécurité des erreurs)
const health = await worker.fetch(new Request('https://iqlab.arpus.workers.dev/api/health', {
  headers: { Origin: 'https://arpus404.github.io' }
}), {});
assert.equal(health.status, 200);
assert.deepEqual(await health.json(), { status: 'ok', providers: { gemini: false, cloudflare: false }, db: false, fallback: 'local' });
assert.equal(health.headers.get('Access-Control-Allow-Origin'), 'https://arpus404.github.io');

const denied = await worker.fetch(new Request('https://iqlab.arpus.workers.dev/api/health', {
  headers: { Origin: 'https://example.invalid' }
}), {});
assert.equal(denied.status, 403);

const invalid = await worker.fetch(new Request('https://iqlab.arpus.workers.dev/api/generate', {
  method: 'POST', headers: { Origin: 'https://arpus404.github.io', 'Content-Type': 'application/json' },
  body: JSON.stringify({ type: 'sql', concept: 'DROP DATABASE', diff: 'Débutant' })
}), {});
assert.equal(invalid.status, 400);

const originalFetch = globalThis.fetch;
try {
  // Gemini nominal sur le schéma actuel
  globalThis.fetch = async () => new Response(JSON.stringify({
    candidates: [{ content: { parts: [{ text: JSON.stringify({ concept: 'WHERE', diff: 'Débutant', prompt: 'Filtre les employés de Nice.', hint: 'Utilise WHERE.', solution: "SELECT * FROM Employer WHERE Ville = 'Nice';" }) }] } }]
  }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  const generated = await worker.fetch(new Request('https://iqlab.arpus.workers.dev/api/generate', {
    method: 'POST', headers: { Origin: 'https://arpus404.github.io', 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'sql', concept: 'WHERE', diff: 'Débutant' })
  }), { GEMINI_API_KEY: 'test-secret' });
  assert.equal(generated.status, 200);
  assert.equal((await generated.json()).provider, 'gemini');

  // Repli Gemini -> Workers AI sur le schéma actuel
  globalThis.fetch = async () => new Response('quota exceeded', { status: 429 });
  const automaticFallback = await worker.fetch(new Request('https://iqlab.arpus.workers.dev/api/generate', {
    method: 'POST', headers: { Origin: 'https://arpus404.github.io', 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'sql', concept: 'WHERE', diff: 'Débutant' })
  }), {
    GEMINI_API_KEY: 'test-secret',
    AI: { run: async () => ({ response: JSON.stringify({ concept: 'WHERE', diff: 'Débutant', prompt: 'Filtre les employés de Lille.', hint: 'Utilise WHERE.', solution: "SELECT * FROM Employer WHERE Ville = 'Lille';" }) }) }
  });
  assert.equal(automaticFallback.status, 200);
  assert.equal((await automaticFallback.json()).provider, 'cloudflare');

  // Normalisation JOIN (y compris variantes comme LEFT JOIN sans collision avec "IN")
  const joinNorm = await worker.fetch(new Request('https://iqlab.arpus.workers.dev/api/generate', {
    method: 'POST', headers: { Origin: 'https://arpus404.github.io', 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'sql', concept: 'JOIN', diff: 'Intermédiaire' })
  }), {
    AI: {
      run: async () => ({
        response: JSON.stringify({
          concept: 'LEFT JOIN',
          diff: 'MEDIUM',
          prompt: 'Relie Employer et Agence.',
          hint: 'Utilise LEFT JOIN sur Ref.',
          solution: 'SELECT e.Nom, a.Localite FROM Employer e LEFT JOIN Agence a ON e.Ref = a.Ref;'
        })
      })
    }
  });
  assert.equal(joinNorm.status, 200);
  const joinBody = await joinNorm.json();
  assert.equal(joinBody.exercise.concept, 'JOIN');
  assert.equal(joinBody.exercise.diff, 'Intermédiaire');

  // Rejet si l'IA utilise une ancienne table ou une requête incompatible avec le moteur
  const legacyRejected = await worker.fetch(new Request('https://iqlab.arpus.workers.dev/api/generate', {
    method: 'POST', headers: { Origin: 'https://arpus404.github.io', 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'sql', concept: 'WHERE', diff: 'Débutant' })
  }), {
    AI: {
      run: async () => ({
        response: JSON.stringify({
          concept: 'WHERE',
          diff: 'Débutant',
          prompt: 'Ancien schéma.',
          hint: 'WHERE',
          solution: "SELECT * FROM capteurs WHERE emplacement = 'Salon';"
        })
      })
    }
  });
  assert.equal(legacyRejected.status, 503);
  const legacyErr = await legacyRejected.json();
  assert.equal(legacyErr.details, undefined, 'Internal error details must not be exposed');

  // Rejet si l'IA génère une difficulté différente du filtre demandé
  const diffMismatch = await worker.fetch(new Request('https://iqlab.arpus.workers.dev/api/generate', {
    method: 'POST', headers: { Origin: 'https://arpus404.github.io', 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'sql', concept: 'SELECT', diff: 'Débutant' })
  }), {
    AI: {
      run: async () => ({
        response: JSON.stringify({
          concept: 'SELECT',
          diff: 'Expert',
          prompt: 'Liste des employés.',
          hint: 'SELECT *',
          solution: 'SELECT * FROM Employer;'
        })
      })
    }
  });
  assert.equal(diffMismatch.status, 503);

  // Masquage des réponses brutes Workers AI sur erreur JSON
  const maskedErrRes = await worker.fetch(new Request('https://iqlab.arpus.workers.dev/api/generate', {
    method: 'POST', headers: { Origin: 'https://arpus404.github.io', 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'sql', concept: 'SELECT', diff: 'Débutant' })
  }), {
    AI: {
      run: async () => ({ choices: [{ message: { content: 'SECRET_RAW_MODEL_DUMP' } }] })
    }
  });
  assert.equal(maskedErrRes.status, 503);
  const maskedText = await maskedErrRes.text();
  assert.ok(!maskedText.includes('SECRET_RAW_MODEL_DUMP'), 'Raw Cloudflare response leaked');
  assert.ok(!maskedText.includes('details'), 'Error details array must not be leaked');
} finally {
  globalThis.fetch = originalFetch;
}

const aiFallback = await worker.fetch(new Request('https://iqlab.arpus.workers.dev/api/generate', {
  method: 'POST', headers: { Origin: 'https://arpus404.github.io', 'Content-Type': 'application/json' },
  body: JSON.stringify({ type: 'code', domain: 'PYTHON', diff: 'Débutant' })
}), { AI: { run: async () => ({ response: JSON.stringify({ diff: 'Débutant', prompt: 'Écris une fonction Python.', hint: 'Utilise def.', solution: 'def addition(a, b): return a + b', keywords: ['def', 'return'] }) }) } });
assert.equal(aiFallback.status, 200);
assert.equal((await aiFallback.json()).provider, 'cloudflare');

const limited = await worker.fetch(new Request('https://iqlab.arpus.workers.dev/api/generate', {
  method: 'POST', headers: { Origin: 'https://arpus404.github.io', 'Content-Type': 'application/json' },
  body: JSON.stringify({ type: 'sql', concept: 'WHERE', diff: 'Débutant' })
}), { API_RATE_LIMITER: { limit: async () => ({ success: false }) } });
assert.equal(limited.status, 429);

// 3. Tests du moteur SQL pédagogique (non-régression)
const db = cloneDefaultDbRows();

// BETWEEN ne doit renvoyer que les 3 salaires dans [1200, 1800], pas Dupont (1875.78)
const betweenRes = evalSelect('SELECT * FROM Employer WHERE Salaire BETWEEN 1200 AND 1800;', db);
assert.equal(betweenRes.rows.length, 3);
assert.ok(!betweenRes.rows.some(r => r.Nom === 'Dupont'));

// Parenthèses + OR + BETWEEN
const parenRes = evalSelect("SELECT * FROM Employer WHERE (Ville = 'Nice' OR Ville = 'Lille') AND Salaire BETWEEN 1500 AND 1900;", db);
assert.deepEqual(parenRes.rows.map(r => r.Nom).sort(), ['Coquet', 'Dupont']);

// Condition invalide ou chaîne sans apostrophes ne doit pas passer
assert.equal(evalSelect('SELECT * FROM Employer WHERE Ville = Nice;', db), null);
assert.equal(evalSelect('SELECT * FROM Employer WHERE FooBarBaz;', db), null);

// Jointure par virgule vs INNER JOIN vs alias de table
const commaJoin = evalSelect("SELECT Region, Nom, Prenom FROM Employer, Agence WHERE Employer.Ref = Agence.Ref AND Localite = 'Lille';", db);
assert.equal(commaJoin.rows.length, 3);
assert.ok(sameSelectResult(
  "SELECT Region, Nom, Prenom FROM Employer INNER JOIN Agence ON Employer.Ref = Agence.Ref WHERE Localite = 'Lille';",
  "SELECT Region, Nom, Prenom FROM Employer, Agence WHERE Employer.Ref = Agence.Ref AND Localite = 'Lille';",
  db
));
assert.ok(sameSelectResult(
  "SELECT a.Region, e.Nom, e.Prenom FROM Employer e JOIN Agence a ON e.Ref = a.Ref WHERE a.Localite = 'Lille';",
  "SELECT Region, Nom, Prenom FROM Employer, Agence WHERE Employer.Ref = Agence.Ref AND Localite = 'Lille';",
  db
));

// Agrégats, DISTINCT, COUNT(DISTINCT ...), GROUP BY, HAVING, alias et ORDER BY
assert.equal(evalSelect('SELECT COUNT(DISTINCT Ville) FROM Employer;', db).value, 3);
const multiAgg = evalSelect('SELECT MIN(Salaire), MAX(Salaire) FROM Employer;', db);
assert.equal(multiAgg.kind, 'table');
assert.equal(multiAgg.rows[0]['MIN(Salaire)'], 1200.89);
assert.equal(multiAgg.rows[0]['MAX(Salaire)'], 1875.78);

const grpOrdAlias = evalSelect('SELECT client, SUM(tarif) AS total FROM Achat GROUP BY client HAVING SUM(tarif) > 40 ORDER BY total DESC;', db);
assert.deepEqual(grpOrdAlias.rows.map(r => r.client), ['Pierre', 'Simon']);
assert.ok(sameSelectResult(
  'SELECT client, SUM(tarif) AS total FROM Achat GROUP BY client HAVING total > 40 ORDER BY SUM(tarif) DESC;',
  'SELECT client, SUM(tarif) FROM Achat GROUP BY client HAVING SUM(tarif) > 40 ORDER BY SUM(tarif) DESC;',
  db
));

// Utilisateur IS NULL
assert.deepEqual(evalSelect('SELECT Nom FROM Utilisateur WHERE Age IS NULL;', db).rows, [{ Nom: 'Dupont' }]);

// DML & équivalence sémantique
const insWithComma = evalDML("INSERT INTO Agence (Ref, Localite, Region) VALUES ('PAR01', 'Paris, Centre', 'IDF');", db);
assert.equal(insWithComma.allRows.at(-1).Localite, 'Paris, Centre');
assert.ok(sameDmlResult(
  "UPDATE Employer SET Salaire = Salaire * 1.2 WHERE Age > 50 AND Ville = 'Nice';",
  "UPDATE Employer SET Salaire = Salaire * 1.2 WHERE Ville = 'Nice' AND Age > 50;",
  db
));
const updAdd = evalDML("UPDATE Employer SET Salaire = Salaire + 100 WHERE Ville = 'Nice' AND Code_postal IS NOT NULL;", db);
assert.equal(updAdd.allRows.find(r => r.Nom === 'Perez').Salaire, 1300.89);
assert.ok(sameDmlResult(
  "DELETE FROM Employer WHERE Ville = 'Nice';",
  "DELETE FROM Employer WHERE Ville = 'Nice'",
  db
));
assert.equal(normSQL("SELECT * FROM Employer WHERE Ville='Nice';"), "select * from employer where ville = 'Nice'");

console.log('OK : fichiers, CSP, absence de clé côté navigateur, syntaxe JS, CORS, validation SQL Worker, masquage d’erreurs, normalisation IA et moteur SQL.');
console.log('Limite : les appels réels aux fournisseurs IA et le rendu navigateur doivent être vérifiés après déploiement Cloudflare.');
