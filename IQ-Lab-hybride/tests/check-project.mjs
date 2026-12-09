import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import worker from '../worker/src/index.js';

const root = process.cwd();
const html = readFileSync(resolve(root, 'index.html'), 'utf8');
const js = readFileSync(resolve(root, 'js/app.js'), 'utf8');
const css = readFileSync(resolve(root, 'css/styles.css'), 'utf8');
const workerSource = readFileSync(resolve(root, 'worker/src/index.js'), 'utf8');

assert.ok(html.includes('href="css/styles.css"'), 'CSS reference missing');
assert.ok(html.includes('src="js/app.js"'), 'JS reference missing');
assert.ok(existsSync(resolve(root, 'worker/src/index.js')), 'Worker entrypoint missing');
assert.ok(css.trim().length > 1000, 'CSS unexpectedly empty');
assert.ok(js.includes('function validate()'), 'SQL validator missing');
assert.ok(js.includes('function evalSelect(sql)'), 'SQL evaluator missing');
assert.ok(js.includes('https://iqlab.arpus.workers.dev/api/generate') || js.includes('AI_API_BASE'), 'Worker API integration missing');
assert.ok(!js.includes('sessionStorage.getItem(ST_API)'), 'Browser API key storage remains');
assert.ok(!js.includes('x-goog-api-key'), 'Gemini key header must stay server-side');
assert.ok(!js.includes('generativelanguage.googleapis.com'), 'Browser must not call Gemini directly');
assert.ok(html.includes('connect-src \'self\' https://iqlab.arpus.workers.dev'), 'CSP must allow only the Worker API');
assert.ok(!/<script\b(?![^>]*\bsrc=)[^>]*>/i.test(html), 'Inline script remains in HTML');
assert.ok(!/script-src[^;]*unsafe-inline/i.test(html), 'Inline script CSP permission should not be needed');
assert.ok(workerSource.includes('GEMINI_API_KEY'), 'Gemini secret integration missing');
assert.ok(workerSource.includes('env.AI.run'), 'Workers AI integration missing');

for (const file of ['js/app.js', 'worker/src/index.js']) {
  const check = spawnSync(process.execPath, ['--check', file], { cwd: root, encoding: 'utf8' });
  assert.equal(check.status, 0, check.stderr || `${file} syntax check failed`);
}

const health = await worker.fetch(new Request('https://iqlab.arpus.workers.dev/api/health', {
  headers: { Origin: 'https://arpus404.github.io' }
}), {});
assert.equal(health.status, 200);
assert.deepEqual(await health.json(), { status: 'ok', providers: { gemini: false, cloudflare: false }, fallback: 'local' });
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

const geminiOriginalFetch = globalThis.fetch;
globalThis.fetch = async () => new Response(JSON.stringify({
  candidates: [{ content: { parts: [{ text: JSON.stringify({ concept: 'WHERE', diff: 'Débutant', prompt: 'Filtre les capteurs du Salon.', hint: 'Utilise WHERE.', solution: "SELECT * FROM capteurs WHERE emplacement = 'Salon';" }) }] } }]
}), { status: 200, headers: { 'Content-Type': 'application/json' } });
const generated = await worker.fetch(new Request('https://iqlab.arpus.workers.dev/api/generate', {
  method: 'POST', headers: { Origin: 'https://arpus404.github.io', 'Content-Type': 'application/json' },
  body: JSON.stringify({ type: 'sql', concept: 'WHERE', diff: 'Débutant' })
}), { GEMINI_API_KEY: 'test-secret' });
globalThis.fetch = geminiOriginalFetch;
assert.equal(generated.status, 200);
assert.equal((await generated.json()).provider, 'gemini');

const fallbackFetch = globalThis.fetch;
globalThis.fetch = async () => new Response('quota exceeded', { status: 429 });
const automaticFallback = await worker.fetch(new Request('https://iqlab.arpus.workers.dev/api/generate', {
  method: 'POST', headers: { Origin: 'https://arpus404.github.io', 'Content-Type': 'application/json' },
  body: JSON.stringify({ type: 'sql', concept: 'WHERE', diff: 'Débutant' })
}), {
  GEMINI_API_KEY: 'test-secret',
  AI: { run: async () => ({ response: JSON.stringify({ concept: 'WHERE', diff: 'Débutant', prompt: 'Filtre les capteurs du Salon.', hint: 'Utilise WHERE.', solution: "SELECT * FROM capteurs WHERE emplacement = 'Salon';" }) }) }
});
globalThis.fetch = fallbackFetch;
assert.equal(automaticFallback.status, 200);
assert.equal((await automaticFallback.json()).provider, 'cloudflare');

const aiFallback = await worker.fetch(new Request('https://iqlab.arpus.workers.dev/api/generate', {
  method: 'POST', headers: { Origin: 'https://arpus404.github.io', 'Content-Type': 'application/json' },
  body: JSON.stringify({ type: 'code', domain: 'PYTHON', diff: 'Débutant' })
}), { AI: { run: async () => ({ response: JSON.stringify({ diff: 'Débutant', prompt: 'Écris une fonction Python.', hint: 'Utilise def.', solution: 'def addition(a, b): return a + b', keywords: ['def', 'return'] }) }) } });
assert.equal(aiFallback.status, 200);
assert.equal((await aiFallback.json()).provider, 'cloudflare');

let rateLimited = false;
const limited = await worker.fetch(new Request('https://iqlab.arpus.workers.dev/api/generate', {
  method: 'POST', headers: { Origin: 'https://arpus404.github.io', 'Content-Type': 'application/json' },
  body: JSON.stringify({ type: 'sql', concept: 'WHERE', diff: 'Débutant' })
}), { API_RATE_LIMITER: { limit: async () => ({ success: rateLimited }) } });
assert.equal(limited.status, 429);

console.log('OK : fichiers, CSP, absence de clé côté navigateur, syntaxe JS, CORS, validation d’entrée, génération Gemini/Workers AI simulée et limiteur.');
console.log('Limite : les appels réels aux fournisseurs et le rendu navigateur doivent être vérifiés après configuration Cloudflare.');
