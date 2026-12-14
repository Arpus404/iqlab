import {
  evalSelect,
  evalDML,
  sameSelectResult,
  sameDmlResult
} from './sql-engine.js';

import {
  SCHEMA_KITS,
  buildFullDbRows,
  getDbRowsForKit,
  rowsToSchema
} from './schema-kits.js';

import {
  SQL_KEYWORDS,
  DDL_KEYWORDS,
  CODE_KEYWORDS_BY_DOMAIN,
  DDL_EXERCISES,
  MODEL_SCENARIOS,
  BADGES,
  COURSE_LESSONS,
  CODE_DOMAINS,
  CODE_TEMPLATES,
  getAllSqlTemplates,
  extractReferencedTables,
  isSqlCompatibleWithKit
} from './local-templates.js';

const AI_API_BASE = 'https://iqlab.arpus.workers.dev';
const STORAGE_KEY = 'iqlab_v1_state';
const ACCOUNTS_KEY = 'iqlab_v1_accounts';
const SESSION_KEY = 'iqlab_v1_session';
const FEEDBACK_COOLDOWN_KEY = 'iqlab_v1_feedback_last_sent';
const FEEDBACK_COOLDOWN_MS = 30000;
const MAX_SQL_LEN = 600;
const MAX_CODE_LEN = 1400;

const FONT_STYLES = {
  sans: {
    label: 'Moderne (Sans)',
    sans: 'Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    mono: '"JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    weight: '400',
    style: 'normal',
    letterSpacing: '0em',
    lineHeight: '1.5'
  },
  mono: {
    label: 'Code & Technique (Mono)',
    sans: '"JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    mono: '"JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    weight: '400',
    style: 'normal',
    letterSpacing: '-0.01em',
    lineHeight: '1.55'
  },
  serif: {
    label: 'Éditorial (Serif)',
    sans: 'Georgia, Cambria, "Times New Roman", Times, serif',
    mono: '"JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    weight: '400',
    style: 'normal',
    letterSpacing: '0em',
    lineHeight: '1.58'
  },
  rounded: {
    label: 'Doux & Arrondi',
    sans: '"Nunito", "Quicksand", "Trebuchet MS", system-ui, sans-serif',
    mono: '"JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    weight: '500',
    style: 'normal',
    letterSpacing: '0.01em',
    lineHeight: '1.55'
  },
  slab: {
    label: 'Atelier Slab',
    sans: '"Rockwell", "Roboto Slab", Georgia, serif',
    mono: '"JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    weight: '500',
    style: 'normal',
    letterSpacing: '0em',
    lineHeight: '1.52'
  },
  display: {
    label: 'Impact & Titres',
    sans: '"Arial Black", "Impact", system-ui, sans-serif',
    mono: '"JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    weight: '700',
    style: 'normal',
    letterSpacing: '0.015em',
    lineHeight: '1.45'
  }
};

const FONT_COLOR_PATTERNS = [
  {
    id: 'auto',
    label: 'Auto (Thème actif)',
    swatches: ['#38bdf8', '#c084fc', '#fbbf24'],
    apply: (root) => {
      root.classList.remove('font-pattern-prism');
      ['--tx', '--tx2', '--sky', '--ind', '--ok', '--warn', '--tok-kw', '--tok-str', '--tok-num']
        .forEach((v) => root.style.removeProperty(v));
    }
  },
  {
    id: 'contrast',
    label: 'Contraste Max (Blanc / Or)',
    swatches: ['#ffffff', '#fde047', '#38bdf8'],
    apply: (root) => {
      root.classList.remove('font-pattern-prism');
      root.style.setProperty('--tx', '#ffffff');
      root.style.setProperty('--tx2', '#e2e8f0');
      root.style.setProperty('--sky', '#fde047');
      root.style.setProperty('--tok-kw', '#fde047');
      root.style.setProperty('--tok-str', '#4ade80');
      root.style.setProperty('--tok-num', '#38bdf8');
    }
  },
  {
    id: 'aurora',
    label: 'Aurore Menthe & Glacier',
    swatches: ['#5eead4', '#7dd3fc'],
    apply: (root) => {
      root.classList.remove('font-pattern-prism');
      root.style.setProperty('--tx', '#ecfeff');
      root.style.setProperty('--tx2', '#99f6e4');
      root.style.setProperty('--sky', '#5eead4');
      root.style.setProperty('--ind', '#7dd3fc');
      root.style.setProperty('--tok-kw', '#5eead4');
      root.style.setProperty('--tok-str', '#7dd3fc');
      root.style.setProperty('--tok-num', '#fde68a');
    }
  },
  {
    id: 'sunset',
    label: 'Coucher Soleil (Corail / Ambre)',
    swatches: ['#fb7185', '#fbbf24', '#f472b6'],
    apply: (root) => {
      root.classList.remove('font-pattern-prism');
      root.style.setProperty('--tx', '#fff1f2');
      root.style.setProperty('--tx2', '#fecdd3');
      root.style.setProperty('--sky', '#fb7185');
      root.style.setProperty('--ind', '#fbbf24');
      root.style.setProperty('--tok-kw', '#fb7185');
      root.style.setProperty('--tok-str', '#fbbf24');
      root.style.setProperty('--tok-num', '#f472b6');
    }
  },
  {
    id: 'cyber',
    label: 'Néon Cyber (Cyan / Magenta)',
    swatches: ['#22d3ee', '#e879f9'],
    apply: (root) => {
      root.classList.remove('font-pattern-prism');
      root.style.setProperty('--tx', '#f0f9ff');
      root.style.setProperty('--tx2', '#bae6fd');
      root.style.setProperty('--sky', '#22d3ee');
      root.style.setProperty('--ind', '#e879f9');
      root.style.setProperty('--tok-kw', '#22d3ee');
      root.style.setProperty('--tok-str', '#e879f9');
      root.style.setProperty('--tok-num', '#facc15');
    }
  },
  {
    id: 'royal',
    label: 'Lavande & Or Royal',
    swatches: ['#c4b5fd', '#facc15'],
    apply: (root) => {
      root.classList.remove('font-pattern-prism');
      root.style.setProperty('--tx', '#faf5ff');
      root.style.setProperty('--tx2', '#e9d5ff');
      root.style.setProperty('--sky', '#c4b5fd');
      root.style.setProperty('--ind', '#facc15');
      root.style.setProperty('--tok-kw', '#c4b5fd');
      root.style.setProperty('--tok-str', '#facc15');
      root.style.setProperty('--tok-num', '#86efac');
    }
  },
  {
    id: 'copper',
    label: 'Terre & Cuivre Brut',
    swatches: ['#fdba74', '#f97316', '#fbbf24'],
    apply: (root) => {
      root.classList.remove('font-pattern-prism');
      root.style.setProperty('--tx', '#ffedd5');
      root.style.setProperty('--tx2', '#fed7aa');
      root.style.setProperty('--sky', '#fb923c');
      root.style.setProperty('--ind', '#fbbf24');
      root.style.setProperty('--tok-kw', '#fb923c');
      root.style.setProperty('--tok-str', '#fde047');
      root.style.setProperty('--tok-num', '#4ade80');
    }
  },
  {
    id: 'prism',
    label: 'Paterne Prisme Dégradé',
    swatches: ['#38bdf8', '#c084fc', '#4ade80', '#fbbf24'],
    apply: (root) => {
      root.classList.add('font-pattern-prism');
      root.style.setProperty('--tx', '#f8fafc');
      root.style.setProperty('--tx2', '#cbd5e1');
      root.style.setProperty('--sky', '#38bdf8');
      root.style.setProperty('--ind', '#c084fc');
      root.style.setProperty('--tok-kw', '#38bdf8');
      root.style.setProperty('--tok-str', '#4ade80');
      root.style.setProperty('--tok-num', '#fbbf24');
    }
  }
];

function createInitialWampState() {
  const baseRows = buildFullDbRows();
  return {
    running: true,
    activeDb: 'cours_sql',
    activeTable: 'employer',
    activeTab: 'overview',
    databases: {
      cours_sql: rowsToSchema(baseRows),
      tp_entreprise: {
        tables: {
          departement: {
            cols: ['id_dept', 'nom_dept', 'budget'],
            types: { id_dept: 'NUMBER', nom_dept: 'TEXT', budget: 'NUMBER' },
            pk: 'id_dept',
            fk: {},
            rows: [
              { id_dept: 10, nom_dept: 'Informatique', budget: 120000 },
              { id_dept: 20, nom_dept: 'Commerce', budget: 95000 },
              { id_dept: 30, nom_dept: 'RH', budget: 60000 }
            ]
          },
          salarie: {
            cols: ['matricule', 'nom', 'poste', 'salaire', 'id_dept'],
            types: { matricule: 'NUMBER', nom: 'TEXT', poste: 'TEXT', salaire: 'NUMBER', id_dept: 'NUMBER' },
            pk: 'matricule',
            fk: { id_dept: 'departement.id_dept' },
            rows: [
              { matricule: 101, nom: 'Moreau', poste: 'Dev Fullstack', salaire: 3400, id_dept: 10 },
              { matricule: 102, nom: 'Leroy', poste: 'Admin BDD', salaire: 3800, id_dept: 10 },
              { matricule: 103, nom: 'Petit', poste: 'Commercial', salaire: 2750, id_dept: 20 }
            ]
          }
        }
      }
    }
  };
}

function normalizeGenMode(mode) {
  const val = String(mode || '').trim().toLowerCase();
  if (val === 'gemini' || val === 'local' || val === 'hybrid') return val;
  return 'hybrid';
}

function defaultState() {
  return {
    xp: 0,
    scoreOk: 0,
    scoreTotal: 0,
    streak: 0,
    solvedIds: [],
    solvedDdlIds: [],
    solvedCodeIds: [],
    badges: [],
    activeTab: 'sql',
    activeCodeDomain: 'CPP',
    courseLevel: 'Débutant',
    courseDomain: 'ALL',
    sidebarCollapsed: false,
    schemaCollapsed: false,
    collapsedTables: {},
    schemaKit: 'complet',
    diff: 'Toutes',
    concept: 'Toutes',
    genMode: 'hybrid',
    ddlCat: 'Toutes',
    codeDiff: 'Toutes',
    scenarioId: MODEL_SCENARIOS[0].id,
    modelStep: 1,
    mStep1Answers: {},
    mStep2Text: '',
    mStep3Text: '',
    ui: {
      theme: 'nuit-ardoise',
      scale: 100,
      fontSize: 15,
      fontStyle: 'sans',
      fontItalic: false,
      fontPattern: 'auto',
      fontColor: '',
      fontHue: null,
      examMode: false
    },
    wamp: createInitialWampState()
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    const base = defaultState();
    return {
      ...base,
      ...parsed,
      genMode: normalizeGenMode(parsed.genMode),
      schemaKit: SCHEMA_KITS[parsed.schemaKit] ? parsed.schemaKit : 'complet',
      collapsedTables: parsed.collapsedTables || {},
      ui: { ...base.ui, ...(parsed.ui || {}) },
      wamp: parsed.wamp && parsed.wamp.databases ? parsed.wamp : createInitialWampState()
    };
  } catch {
    return defaultState();
  }
}

let state = loadState();
let dbRows = getDbRowsForKit(state.schemaKit || 'complet');
let customDbActive = false;
let currentQ = null;
let currentDdl = null;
let currentCodeQ = null;
let aiAvailable = false;
let aiProviders = { gemini: false, cloudflare: false };
let isGeneratingAi = false;
let timerInterval = null;
let timerLeft = 90;
let currentUser = null;

const $ = (id) => document.getElementById(id);

function isSqlCompatibleWithActiveKit(sql) {
  return isSqlCompatibleWithKit(sql, dbRows);
}

function getUserKey(username) {
  return String(username || '').trim().toLowerCase();
}

function loadAccounts() {
  try {
    return JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || '{}');
  } catch {
    return {};
  }
}

function saveAccounts(accs) {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accs));
  } catch {
    // Stockage indisponible
  }
}

function loadSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveSession(userObj) {
  try {
    if (userObj) localStorage.setItem(SESSION_KEY, JSON.stringify(userObj));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    // Stockage indisponible
  }
}

function snapshotProgress() {
  return {
    xp: state.xp,
    scoreOk: state.scoreOk,
    scoreTotal: state.scoreTotal,
    streak: state.streak,
    solvedIds: [...(state.solvedIds || [])],
    solvedDdlIds: [...(state.solvedDdlIds || [])],
    solvedCodeIds: [...(state.solvedCodeIds || [])],
    badges: [...(state.badges || [])]
  };
}

function applyProgressSnapshot(prog) {
  if (!prog) return;
  state.xp = Number(prog.xp || 0);
  state.scoreOk = Number(prog.scoreOk || 0);
  state.scoreTotal = Number(prog.scoreTotal || 0);
  state.streak = Number(prog.streak || 0);
  state.solvedIds = Array.isArray(prog.solvedIds) ? [...prog.solvedIds] : [];
  state.solvedDdlIds = Array.isArray(prog.solvedDdlIds) ? [...prog.solvedDdlIds] : [];
  state.solvedCodeIds = Array.isArray(prog.solvedCodeIds) ? [...prog.solvedCodeIds] : [];
  state.badges = Array.isArray(prog.badges) ? [...prog.badges] : [];
  updateHeaderStats();
  renderBadges();
}

function syncAccountProgress() {
  if (!currentUser || !currentUser.username) return;
  const accounts = loadAccounts();
  const key = getUserKey(currentUser.username);
  if (accounts[key]) {
    accounts[key].progress = snapshotProgress();
    accounts[key].updatedAt = new Date().toISOString();
    saveAccounts(accounts);
  }
  if (currentUser.token) {
    fetch(`${AI_API_BASE}/api/progress`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${currentUser.token}`
      },
      body: JSON.stringify({ state: snapshotProgress() })
    }).catch(() => {});
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Stockage indisponible
  }
  syncAccountProgress();
}

function getLevelInfo(xp) {
  const level = Math.floor(xp / 100) + 1;
  const intoLevel = xp % 100;
  return { level, intoLevel, toNext: 100 - intoLevel };
}

function showAlert(msg) {
  const bar = $('alertBar');
  const txt = $('alertTxt');
  if (!bar || !txt) return;
  txt.textContent = msg;
  bar.classList.remove('hidden');
}

function hideAlert() {
  $('alertBar')?.classList.add('hidden');
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function setStatusBadge(el, solved, idleLabel = 'À résoudre', doneLabel = '✅ Déjà résolu') {
  if (!el) return;
  el.classList.add('status-badge');
  el.classList.toggle('done', Boolean(solved));
  el.textContent = solved ? doneLabel : idleLabel;
}

function highlightSqlTokens(sql) {
  const safe = escapeHtml(sql);
  const kwPattern = /\b(SELECT|DISTINCT|FROM|WHERE|AND|OR|BETWEEN|IN|LIKE|IS NOT NULL|IS NULL|ORDER BY|ASC|DESC|LIMIT|COUNT|AVG|SUM|MIN|MAX|GROUP BY|HAVING|INNER JOIN|LEFT JOIN|RIGHT JOIN|JOIN|ON|INSERT INTO|VALUES|UPDATE|SET|DELETE FROM|CREATE TABLE|ALTER TABLE|ADD COLUMN|MODIFY COLUMN|DROP COLUMN|PRIMARY KEY|FOREIGN KEY|REFERENCES|NOT NULL|UNIQUE|INT|VARCHAR|DECIMAL|FLOAT|DATE)\b/gi;
  return safe
    .replace(/('[^']*')/g, '<span class="tok-str">$1</span>')
    .replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="tok-num">$1</span>')
    .replace(kwPattern, (m) => `<span class="tok-kw">${m.toUpperCase()}</span>`);
}

function applySchemaKit(kitKey, notify = false) {
  const safeKey = SCHEMA_KITS[kitKey] ? kitKey : 'complet';
  state.schemaKit = safeKey;
  dbRows = getDbRowsForKit(safeKey);
  customDbActive = false;
  saveState();
  syncSchemaKitControls();
  renderSchema();
  if (state.activeTab === 'ddl') {
    pickDdlQuestion();
  }
  if (notify) {
    const kit = SCHEMA_KITS[safeKey];
    showAlert(`Kit chargé : ${kit.label} — ${kit.desc}`);
  }
}

function syncSchemaKitControls() {
  const activeKey = SCHEMA_KITS[state.schemaKit] ? state.schemaKit : 'complet';
  document.querySelectorAll('[data-schemakit-select]').forEach((sel) => {
    if (sel.value !== activeKey) sel.value = activeKey;
  });
}

function ensureSchemaKitControls() {
  const schemaHead = $('schemaBtn')?.parentElement;
  if (schemaHead && !$('schemaKitSel')) {
    const sel = document.createElement('select');
    sel.id = 'schemaKitSel';
    sel.className = 'wamp-in';
    sel.setAttribute('data-schemakit-select', '1');
    sel.setAttribute('aria-label', 'Kit de schéma de base');
    sel.style.cssText = 'max-width:190px;font-size:.76rem;padding:4px 7px;';
    sel.innerHTML = Object.entries(SCHEMA_KITS)
      .map(([k, v]) => `<option value="${escapeHtml(k)}">${escapeHtml(v.label)}</option>`)
      .join('');
    schemaHead.insertBefore(sel, $('schemaBtn'));

    sel.addEventListener('change', (e) => {
      applySchemaKit(e.target.value, true);
      pickSqlQuestion(getDefaultEngineLabel());
    });
  }

  if ($('sqlFiltersBox') && !$('sqlKitFilterBox')) {
    const wrap = document.createElement('div');
    wrap.id = 'sqlKitFilterBox';
    wrap.style.marginTop = '8px';
    wrap.innerHTML = `
      <label class="lbl" for="sqlKitSel">KIT DE SCHÉMA ACTIF</label>
      <select id="sqlKitSel" data-schemakit-select="1">
        ${Object.entries(SCHEMA_KITS)
          .map(([k, v]) => `<option value="${escapeHtml(k)}">${escapeHtml(v.label)}</option>`)
          .join('')}
      </select>
    `;
    $('sqlFiltersBox').appendChild(wrap);
    $('sqlKitSel')?.addEventListener('change', (e) => {
      applySchemaKit(e.target.value, true);
      pickSqlQuestion(getDefaultEngineLabel());
    });
  }

  syncSchemaKitControls();
}

function syncGenModeControls() {
  const mode = normalizeGenMode(state.genMode);
  state.genMode = mode;
  document.querySelectorAll('[data-genmode-select]').forEach((sel) => {
    if (sel.value !== mode) sel.value = mode;
  });
  updateModePill();
}

function updateModePill() {
  const pill = $('modePill');
  if (!pill) return;
  const mode = normalizeGenMode(state.genMode);
  if (mode === 'local') {
    pill.textContent = '⚡ Mode Local (Gabarits)';
    return;
  }
  if (mode === 'gemini') {
    pill.textContent = aiProviders.gemini
      ? '✨ Mode Gemini (Direct)'
      : '⚠️ Mode Gemini (Repli)';
    return;
  }
  pill.textContent = aiAvailable
    ? '✨ IA hybride disponible'
    : '⚡ Mode Local (Moteur SQL)';
}

function getDefaultEngineLabel() {
  const mode = normalizeGenMode(state.genMode);
  if (mode === 'local') return 'Local';
  if (mode === 'gemini') return aiProviders.gemini ? 'Gemini' : 'Local';
  return aiAvailable ? 'Hybride IA' : 'Local';
}

function ensureGenModeSelectors() {
  const buildSelectHtml = (id) => `
    <div style="margin-top:8px;">
      <label class="lbl" for="${id}">MODE DE GÉNÉRATION</label>
      <select id="${id}" data-genmode-select="1">
        <option value="hybrid">Hybride (Gemini + Workers AI + Local)</option>
        <option value="gemini">Gemini uniquement (avec repli local)</option>
        <option value="local">Local uniquement (sans IA)</option>
      </select>
    </div>
  `;

  if ($('sqlFiltersBox') && !$('sqlGenModeSel')) {
    const wrap = document.createElement('div');
    wrap.innerHTML = buildSelectHtml('sqlGenModeSel');
    $('sqlFiltersBox').appendChild(wrap.firstElementChild);
  }

  if ($('codeFiltersBox') && !$('codeGenModeSel')) {
    const wrap = document.createElement('div');
    wrap.innerHTML = buildSelectHtml('codeGenModeSel');
    $('codeFiltersBox').appendChild(wrap.firstElementChild);
  }

  document.querySelectorAll('[data-genmode-select]').forEach((sel) => {
    if (sel.dataset.bound === '1') return;
    sel.dataset.bound = '1';
    sel.addEventListener('change', (e) => {
      state.genMode = normalizeGenMode(e.target.value);
      saveState();
      syncGenModeControls();
      if (state.activeTab === 'code') {
        if (state.genMode === 'local') pickCodeQuestion('Local');
        else generateCodeQuestionWithAI();
      } else {
        if (state.genMode === 'local') pickSqlQuestion('Local');
        else generateSqlQuestionWithAI();
      }
    });
  });

  syncGenModeControls();
}

function updateAccountButton() {
  const btn = $('accountBtn');
  if (!btn) return;
  if (currentUser && currentUser.username) {
    btn.innerHTML = `👤 <span>${escapeHtml(currentUser.username)}</span>`;
    btn.classList.add('btn-ok');
  } else {
    btn.innerHTML = `👤 <span>Compte</span>`;
    btn.classList.remove('btn-ok');
  }
}

function ensureAccountUi() {
  const topRight = document.querySelector('.top-right');
  if (topRight && !$('accountBtn')) {
    const accBtn = document.createElement('button');
    accBtn.type = 'button';
    accBtn.id = 'accountBtn';
    accBtn.className = 'btn';
    accBtn.setAttribute('aria-label', 'Gérer mon compte');
    accBtn.innerHTML = '👤 <span>Compte</span>';
    const settingsBtn = $('settingsBtn');
    if (settingsBtn && settingsBtn.parentElement === topRight) {
      topRight.insertBefore(accBtn, settingsBtn);
    } else {
      topRight.appendChild(accBtn);
    }
    accBtn.addEventListener('click', openAccountModal);
  }

  if (!$('accountModal')) {
    const backdrop = document.createElement('div');
    backdrop.id = 'accountModal';
    backdrop.className = 'backdrop hidden';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', 'Compte utilisateur IQ Lab');
    backdrop.innerHTML = `
      <div class="modal" style="max-width:460px;">
        <div class="flex-bt" style="margin-bottom:12px;">
          <strong style="font-size:1.05rem;color:var(--sky);">👤 Espace Compte IQ Lab</strong>
          <button type="button" id="closeAccountModalBtn" class="btn" style="padding:4px 9px;">✕</button>
        </div>
        <div id="accountModalBody"></div>
      </div>
    `;
    document.body.appendChild(backdrop);

    $('closeAccountModalBtn')?.addEventListener('click', () => {
      $('accountModal')?.classList.add('hidden');
    });
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) backdrop.classList.add('hidden');
    });
  }

  updateAccountButton();
}

function renderLocalAccountsSummaryHtml() {
  const list = Object.values(loadAccounts());
  if (!list.length) return '';
  return `
    <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--bd);">
      <div class="lbl" style="margin-bottom:6px;">Comptes mémorisés sur ce navigateur (${list.length})</div>
      <div class="row">
        ${list.map((a) => `<span class="chip"><strong>${escapeHtml(a.username)}</strong> · ${a.progress?.xp ?? 0} XP</span>`).join('')}
      </div>
    </div>
  `;
}

function renderAccountModalContent(mode = 'login', feedbackMsg = '', isError = false) {
  const body = $('accountModalBody');
  if (!body) return;

  if (currentUser && currentUser.username) {
    const info = getLevelInfo(state.xp);
    body.innerHTML = `
      <div class="card" style="background:var(--elev);margin-bottom:12px;">
        <div class="flex-bt">
          <div>
            <strong style="font-size:1rem;">${escapeHtml(currentUser.username)}</strong>
            <div style="font-size:.76rem;color:var(--tx2);">${currentUser.token ? 'Synchronisé avec D1 (iqlab_db)' : 'Session locale'}</div>
          </div>
          <span class="pill ai">Connecté</span>
        </div>
        <div class="row" style="margin-top:12px;">
          <span class="chip">Niveau <strong>${info.level}</strong></span>
          <span class="chip"><strong>${state.xp} XP</strong></span>
          <span class="chip">Score <strong>${state.scoreOk}/${state.scoreTotal}</strong></span>
          <span class="chip">Badges <strong>${state.badges.length}/${BADGES.length}</strong></span>
        </div>
      </div>
      ${feedbackMsg ? `<div class="fb ${isError ? 'ko' : 'ok'}" style="margin-bottom:12px;padding:10px;">${escapeHtml(feedbackMsg)}</div>` : ''}
      <div class="flex-bt">
        <button type="button" id="syncAccountNowBtn" class="btn btn-primary">💾 Sauvegarder</button>
        <button type="button" id="logoutAccountBtn" class="btn btn-warn">Se déconnecter</button>
      </div>
      ${renderLocalAccountsSummaryHtml()}
    `;

    $('syncAccountNowBtn')?.addEventListener('click', () => {
      syncAccountProgress();
      renderAccountModalContent('profile', 'Progression sauvegardée.', false);
    });

    $('logoutAccountBtn')?.addEventListener('click', () => {
      currentUser = null;
      saveSession(null);
      updateAccountButton();
      renderAccountModalContent('login', 'Déconnecté.', false);
    });
    return;
  }

  const isRegister = mode === 'register';
  body.innerHTML = `
    <div class="row" style="margin-bottom:12px;">
      <button type="button" id="switchToLoginBtn" class="btn ${!isRegister ? 'btn-primary' : ''}" style="flex:1;">Se connecter</button>
      <button type="button" id="switchToRegisterBtn" class="btn ${isRegister ? 'btn-primary' : ''}" style="flex:1;">Créer un compte</button>
    </div>
    ${feedbackMsg ? `<div class="fb ${isError ? 'ko' : 'ok'}" style="margin-bottom:12px;padding:10px;">${escapeHtml(feedbackMsg)}</div>` : ''}
    <form id="accountAuthForm" style="display:flex;flex-direction:column;gap:10px;">
      <div>
        <label class="lbl" for="accUsernameIn">Nom d'utilisateur</label>
        <input type="text" id="accUsernameIn" required placeholder="Ex: AlexDev" autocomplete="username">
      </div>
      <div>
        <label class="lbl" for="accPassIn">Mot de passe</label>
        <input type="password" id="accPassIn" required placeholder="••••••••" autocomplete="${isRegister ? 'new-password' : 'current-password'}">
      </div>
      <button type="submit" class="btn btn-ok" style="margin-top:4px;">
        ${isRegister ? '✨ Créer mon compte' : '🔐 Se connecter'}
      </button>
    </form>
    ${renderLocalAccountsSummaryHtml()}
  `;

  $('switchToLoginBtn')?.addEventListener('click', () => renderAccountModalContent('login'));
  $('switchToRegisterBtn')?.addEventListener('click', () => renderAccountModalContent('register'));

  $('accountAuthForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = ($('accUsernameIn')?.value || '').trim();
    const password = ($('accPassIn')?.value || '').trim();
    const key = getUserKey(username);

    if (username.length < 2 || password.length < 4) {
      renderAccountModalContent(mode, 'Nom d’utilisateur (2 car. min.) et mot de passe (4 car. min.) requis.', true);
      return;
    }

    const accounts = loadAccounts();

    if (isRegister) {
      try {
        const res = await fetch(`${AI_API_BASE}/api/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password, state: snapshotProgress() })
        });
        if (res.ok) {
          const data = await res.json();
          const finalName = data.user?.username || username;
          currentUser = { username: finalName, token: data.token || null };
          accounts[getUserKey(finalName)] = { username: finalName, password, progress: snapshotProgress() };
          saveAccounts(accounts);
          saveSession(currentUser);
          updateAccountButton();
          renderAccountModalContent('profile', 'Compte créé sur le serveur.', false);
          return;
        }
      } catch {
        // Repli local
      }

      if (accounts[key]) {
        renderAccountModalContent('register', 'Ce nom d’utilisateur est déjà pris.', true);
        return;
      }
      accounts[key] = { username, password, progress: snapshotProgress() };
      saveAccounts(accounts);
      currentUser = { username, token: null };
      saveSession(currentUser);
      updateAccountButton();
      renderAccountModalContent('profile', 'Compte créé en local.', false);
    } else {
      try {
        const res = await fetch(`${AI_API_BASE}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password })
        });
        if (res.ok) {
          const data = await res.json();
          const finalName = data.user?.username || username;
          currentUser = { username: finalName, token: data.token || null };
          if (data.state || data.progress) applyProgressSnapshot(data.state || data.progress);
          saveSession(currentUser);
          saveState();
          updateAccountButton();
          renderAccountModalContent('profile', 'Connexion réussie.', false);
          return;
        }
      } catch {
        // Repli local
      }

      const acc = accounts[key];
      if (!acc || acc.password !== password) {
        renderAccountModalContent('login', 'Nom d’utilisateur ou mot de passe incorrect.', true);
        return;
      }
      currentUser = { username: acc.username, token: null };
      if (acc.progress) applyProgressSnapshot(acc.progress);
      saveSession(currentUser);
      saveState();
      updateAccountButton();
      renderAccountModalContent('profile', `Connecté en tant que ${acc.username}.`, false);
    }
  });
}

function openAccountModal() {
  ensureAccountUi();
  renderAccountModalContent(currentUser ? 'profile' : 'login');
  $('accountModal')?.classList.remove('hidden');
}

function isLowEffortFeedback(text) {
  const compact = String(text || '').replace(/\s+/g, '');
  if (compact.length < 5) return true;
  if (/(.)\1{4,}/i.test(compact)) return true;
  const counts = new Map();
  for (const ch of compact.toLowerCase()) {
    counts.set(ch, (counts.get(ch) || 0) + 1);
  }
  const maxFreq = Math.max(...counts.values());
  return maxFreq / compact.length > 0.75;
}

function initFeedbackModal() {
  const modal = $('ideaModal');
  const openBtn = $('ideaBtn');
  const closeBtn = $('closeIdeaBtn');
  const cancelBtn = $('cancelIdeaBtn');
  const sendBtn = $('sendIdeaBtn');
  const catSel = $('ideaCategorySel');
  const authorInp = $('ideaAuthorInput');
  const msgInp = $('ideaMessageInput');
  const statusEl = $('ideaStatus');

  if (!modal || !openBtn || !sendBtn || !msgInp) return;

  const defaultBtnText = sendBtn.textContent.trim() || 'Envoyer sur Discord';
  let cooldownTimer = null;
  let lastSubmittedMsg = '';

  const setStatus = (text, color = 'var(--tx2)') => {
    if (!statusEl) return;
    statusEl.textContent = text;
    statusEl.style.color = color;
  };

  const getRemainingCooldownMs = () => {
    try {
      const last = Number(localStorage.getItem(FEEDBACK_COOLDOWN_KEY) || 0);
      return Math.max(0, FEEDBACK_COOLDOWN_MS - (Date.now() - last));
    } catch {
      return 0;
    }
  };

  const refreshCooldownUi = () => {
    const remMs = getRemainingCooldownMs();
    if (remMs > 0) {
      const secs = Math.ceil(remMs / 1000);
      sendBtn.disabled = true;
      sendBtn.textContent = `Patiente ${secs}s...`;
      if (!cooldownTimer) {
        cooldownTimer = setInterval(refreshCooldownUi, 500);
      }
      return true;
    }
    if (cooldownTimer) {
      clearInterval(cooldownTimer);
      cooldownTimer = null;
    }
    sendBtn.disabled = false;
    sendBtn.textContent = defaultBtnText;
    return false;
  };

  const openModal = () => {
    setStatus('');
    if (authorInp && !authorInp.value.trim() && currentUser?.username) {
      authorInp.value = currentUser.username;
    }
    refreshCooldownUi();
    modal.classList.remove('hidden');
    msgInp.focus();
  };

  const closeModal = () => {
    modal.classList.add('hidden');
  };

  openBtn.addEventListener('click', openModal);
  closeBtn?.addEventListener('click', closeModal);
  cancelBtn?.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  sendBtn.addEventListener('click', async () => {
    if (refreshCooldownUi()) {
      setStatus('Patiente quelques secondes avant de renvoyer un message.', 'var(--warn, #fbbf24)');
      return;
    }

    const message = msgInp.value.trim();
    const category = catSel?.value || 'Idée / Suggestion';
    const author = (authorInp?.value || '').trim() || currentUser?.username || 'Anonyme';

    if (message.length < 5) {
      setStatus('Écris au moins 5 caractères avant d’envoyer.', 'var(--err, #f87171)');
      msgInp.focus();
      return;
    }

    if (isLowEffortFeedback(message)) {
      setStatus('Écris un message clair et non répétitif avant d’envoyer.', 'var(--err, #f87171)');
      msgInp.focus();
      return;
    }

    if (lastSubmittedMsg && message.toLowerCase() === lastSubmittedMsg.toLowerCase()) {
      setStatus('Ce message vient déjà d’être envoyé.', 'var(--warn, #fbbf24)');
      return;
    }

    sendBtn.disabled = true;
    setStatus('Envoi en cours vers Discord...');

    try {
      const res = await fetch(`${AI_API_BASE}/api/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category, author, message })
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || `Erreur HTTP ${res.status}`);
      }

      lastSubmittedMsg = message;
      try {
        localStorage.setItem(FEEDBACK_COOLDOWN_KEY, String(Date.now()));
      } catch {
        // Stockage indisponible
      }

      msgInp.value = '';
      setStatus('Merci ! Ton message a bien été publié sur Discord.', 'var(--ok, #4ade80)');
      refreshCooldownUi();
    } catch (err) {
      setStatus(err?.message || 'Impossible d’envoyer le message.', 'var(--err, #f87171)');
      refreshCooldownUi();
    }
  });
}

function hexToRgb(hex) {
  const clean = String(hex || '').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16)
  };
}

function hslToHex(h, s, l) {
  const hue = ((Number(h) % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, Number(s))) / 100;
  const lig = Math.max(0, Math.min(100, Number(l))) / 100;
  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lig - c / 2;
  let r1 = 0, g1 = 0, b1 = 0;
  if (hue < 60) { r1 = c; g1 = x; }
  else if (hue < 120) { r1 = x; g1 = c; }
  else if (hue < 180) { g1 = c; b1 = x; }
  else if (hue < 240) { g1 = x; b1 = c; }
  else if (hue < 300) { r1 = x; b1 = c; }
  else { r1 = c; b1 = x; }
  const toHex = (n) => Math.round((n + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r1)}${toHex(g1)}${toHex(b1)}`;
}

function syncFontPatternButtons() {
  const activeId = state.ui.fontPattern || 'auto';
  document.querySelectorAll('.font-pattern-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.pattern === activeId);
  });
}

function applyCustomFontColor(hexColor, hueDeg = null) {
  const root = document.documentElement;
  const normalized = (hexColor || '').trim();
  if (!normalized) {
    state.ui.fontColor = '';
    if (hueDeg === null) state.ui.fontHue = null;
    root.style.removeProperty('--font-custom-color');
    root.style.removeProperty('--font-custom-muted');
    root.style.removeProperty('--font-custom-accent');
    if ($('fontColorHex')) $('fontColorHex').value = '';
    if ($('fontColorHue') && hueDeg === null) $('fontColorHue').value = '200';
    applyUiSettings();
    saveState();
    return;
  }

  const rgb = hexToRgb(normalized);
  if (!rgb) return;
  const upperHex = normalized.startsWith('#') ? normalized.toUpperCase() : `#${normalized.toUpperCase()}`;
  state.ui.fontColor = upperHex;
  if (typeof hueDeg === 'number' && !Number.isNaN(hueDeg)) {
    state.ui.fontHue = hueDeg;
  }

  const accentHex = hslToHex(((state.ui.fontHue ?? 200) + 45) % 360, 88, 68);
  root.style.setProperty('--font-custom-color', upperHex);
  root.style.setProperty('--font-custom-muted', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.78)`);
  root.style.setProperty('--font-custom-accent', accentHex);

  if ($('fontColorPicker')) $('fontColorPicker').value = upperHex;
  if ($('fontColorHex')) $('fontColorHex').value = upperHex;
  if ($('fontColorHue') && typeof state.ui.fontHue === 'number') {
    $('fontColorHue').value = String(state.ui.fontHue);
  }

  applyUiSettings();
  saveState();
}

function ensureFontCustomizerControls() {
  const modal = $('settingsModal');
  if (!modal) return;
  const modalCard = modal.querySelector('.modal') || modal.querySelector('.modal-card') || modal.firstElementChild;
  if (!modalCard) return;

  let box = $('fontCustomizerBox');
  if (!box) {
    box = document.createElement('div');
    box.id = 'fontCustomizerBox';
    box.style.cssText = 'margin-top:12px;padding-top:12px;border-top:1px solid var(--bd);display:flex;flex-direction:column;gap:10px;';

    const swatchesHtml = FONT_COLOR_PATTERNS.map((p) => {
      const dots = p.swatches
        .map((c) => `<span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${c};border:1px solid rgba(255,255,255,0.25);"></span>`)
        .join('');
      return `
        <button type="button" class="btn font-pattern-btn" data-pattern="${p.id}" style="justify-content:space-between;font-size:0.78rem;padding:6px 9px;">
          <span>${escapeHtml(p.label)}</span>
          <span style="display:inline-flex;gap:3px;align-items:center;margin-left:6px;">${dots}</span>
        </button>
      `;
    }).join('');

    box.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        <strong style="font-size:0.85rem;color:var(--sky);">🎨 Styles &amp; Paternes de Couleurs de Police</strong>
        <select id="fontStyleSel" class="wamp-in" style="max-width:210px;" aria-label="Style de police">
          ${Object.entries(FONT_STYLES).map(([k, v]) => `<option value="${k}">${escapeHtml(v.label)}</option>`).join('')}
        </select>
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        <label style="display:inline-flex;align-items:center;gap:6px;font-size:0.8rem;cursor:pointer;">
          <input type="checkbox" id="italicTextChk" class="switch-chk">
          <span>Italique</span>
        </label>
        <div style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <input type="color" id="fontColorPicker" value="#38bdf8" aria-label="Couleur personnalisée de la police" style="width:32px;height:28px;padding:0;border:none;background:none;cursor:pointer;">
          <input type="text" id="fontColorHex" class="wamp-in mono" maxlength="7" placeholder="#38BDF8" aria-label="Code hexadécimal couleur police" style="width:86px;">
          <input type="range" id="fontColorHue" min="0" max="359" step="1" value="200" aria-label="Teinte couleur police" style="width:90px;">
          <button type="button" id="resetFontColorBtn" class="btn" style="padding:4px 8px;font-size:0.74rem;">Réinit.</button>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:6px;">
        ${swatchesHtml}
      </div>
    `;

    const footerRow = modalCard.querySelector('.flex-bt:last-child');
    if (footerRow) {
      modalCard.insertBefore(box, footerRow);
    } else {
      modalCard.appendChild(box);
    }

    $('fontStyleSel')?.addEventListener('change', (e) => {
      state.ui.fontStyle = e.target.value;
      applyUiSettings();
      saveState();
    });

    $('italicTextChk')?.addEventListener('change', (e) => {
      state.ui.fontItalic = Boolean(e.target.checked);
      applyUiSettings();
      saveState();
    });

    box.querySelectorAll('.font-pattern-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.ui.fontPattern = btn.dataset.pattern || 'auto';
        state.ui.fontColor = '';
        state.ui.fontHue = null;
        if ($('fontColorHex')) $('fontColorHex').value = '';
        applyUiSettings();
        saveState();
      });
    });

    $('fontColorPicker')?.addEventListener('input', (e) => {
      state.ui.fontPattern = 'custom';
      applyCustomFontColor(e.target.value);
    });

    $('fontColorHex')?.addEventListener('change', (e) => {
      const val = e.target.value.trim();
      if (!val) {
        applyCustomFontColor('');
        return;
      }
      const withHash = val.startsWith('#') ? val : `#${val}`;
      if (hexToRgb(withHash)) {
        state.ui.fontPattern = 'custom';
        applyCustomFontColor(withHash);
      }
    });

    $('fontColorHue')?.addEventListener('input', (e) => {
      const hue = Number(e.target.value);
      const hex = hslToHex(hue, 92, 68);
      state.ui.fontPattern = 'custom';
      applyCustomFontColor(hex, hue);
    });

    $('resetFontColorBtn')?.addEventListener('click', () => {
      state.ui.fontPattern = 'auto';
      applyCustomFontColor('');
    });
  }

  if ($('fontStyleSel')) $('fontStyleSel').value = state.ui.fontStyle || 'sans';
  if ($('italicTextChk')) $('italicTextChk').checked = Boolean(state.ui.fontItalic);
  if ($('fontColorHex')) $('fontColorHex').value = state.ui.fontColor || '';
  if ($('fontColorPicker') && state.ui.fontColor) $('fontColorPicker').value = state.ui.fontColor;
  if ($('fontColorHue') && typeof state.ui.fontHue === 'number') $('fontColorHue').value = String(state.ui.fontHue);
  syncFontPatternButtons();
}

function applyUiSettings() {
  const ui = state.ui;
  const root = document.documentElement;
  root.setAttribute('data-theme', ui.theme || 'nuit-ardoise');
  root.style.setProperty('--ui-scale', String((ui.scale || 100) / 100));
  root.style.setProperty('--font-size', `${ui.fontSize || 15}px`);
  root.style.setProperty('--code-size', `${Math.max(12, (ui.fontSize || 15) - 1)}px`);

  const fStyle = FONT_STYLES[ui.fontStyle] || FONT_STYLES.sans;
  root.style.setProperty('--font-sans', fStyle.sans);
  root.style.setProperty('--font-mono', fStyle.mono);
  root.style.setProperty('--ui-font-weight', fStyle.weight);
  root.style.setProperty('--ui-font-style', ui.fontItalic ? 'italic' : fStyle.style);
  root.style.setProperty('--ui-letter-spacing', fStyle.letterSpacing);
  root.style.setProperty('--ui-line-height', fStyle.lineHeight);
  root.classList.toggle('ui-italic-text', Boolean(ui.fontItalic));

  const patternObj = FONT_COLOR_PATTERNS.find((p) => p.id === (ui.fontPattern || 'auto')) || FONT_COLOR_PATTERNS[0];
  patternObj.apply(root);

  if (ui.fontColor && hexToRgb(ui.fontColor)) {
    const rgb = hexToRgb(ui.fontColor);
    root.style.setProperty('--tx', ui.fontColor);
    root.style.setProperty('--tx2', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.78)`);
  }

  if ($('themeSel')) $('themeSel').value = ui.theme || 'nuit-ardoise';
  if ($('scaleRange')) $('scaleRange').value = String(ui.scale || 100);
  if ($('scaleVal')) $('scaleVal').textContent = `${ui.scale || 100}%`;
  if ($('fontRange')) $('fontRange').value = String(ui.fontSize || 15);
  if ($('fontVal')) $('fontVal').textContent = `${ui.fontSize || 15}px`;
  if ($('examChk')) $('examChk').checked = Boolean(ui.examMode);

  ensureFontCustomizerControls();
  syncTimerVisibility();
}

function updateHeaderStats() {
  const info = getLevelInfo(state.xp);
  if ($('lvlDisp')) $('lvlDisp').textContent = String(info.level);
  if ($('xpDisp')) $('xpDisp').textContent = `${state.xp} XP`;
  if ($('scoreDisp')) $('scoreDisp').textContent = `${state.scoreOk} / ${state.scoreTotal}`;
  if ($('streakDisp')) $('streakDisp').textContent = `${state.streak} 🔥`;
}

function awardPoints(pts, isCorrect) {
  state.scoreTotal += 1;
  if (isCorrect) {
    state.scoreOk += 1;
    state.streak += 1;
    state.xp += pts;
  } else {
    state.streak = 0;
  }
  updateHeaderStats();
  saveState();
}

function syncTimerVisibility() {
  const pill = $('timerPill');
  if (!pill) return;
  if (state.ui.examMode && state.activeTab === 'sql') {
    pill.classList.remove('hidden');
    startQuestionTimer();
  } else {
    pill.classList.add('hidden');
    stopQuestionTimer();
  }
}

function startQuestionTimer() {
  stopQuestionTimer();
  timerLeft = 90;
  renderTimer();
  timerInterval = setInterval(() => {
    timerLeft -= 1;
    renderTimer();
    if (timerLeft <= 0) {
      stopQuestionTimer();
      const fb = $('fbBox');
      if (fb) {
        fb.className = 'fb ko';
        fb.classList.remove('hidden');
        fb.innerHTML = `<strong>⏱️ Temps écoulé !</strong> Clique sur <em>Régénérer une question</em> pour continuer.`;
      }
    }
  }, 1000);
}

function stopQuestionTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function renderTimer() {
  const pill = $('timerPill');
  if (!pill) return;
  const mins = String(Math.floor(timerLeft / 60)).padStart(2, '0');
  const secs = String(timerLeft % 60).padStart(2, '0');
  pill.textContent = `⏱️ ${mins}:${secs}`;
}

function applySidebarState() {
  const sb = $('leftSidebar');
  const btn = $('sbToggleBtn');
  if (!sb || !btn) return;
  sb.classList.toggle('collapsed', Boolean(state.sidebarCollapsed));
  btn.textContent = state.sidebarCollapsed ? '»' : '«';
  btn.setAttribute('aria-expanded', String(!state.sidebarCollapsed));
}

function setActiveTab(tabName) {
  state.activeTab = tabName;
  saveState();

  const views = {
    sql: $('sqlView'),
    ddl: $('ddlView'),
    model: $('modelView'),
    course: $('courseView'),
    code: $('codeView'),
    wamp: $('wampView')
  };
  Object.entries(views).forEach(([key, el]) => {
    if (el) el.classList.toggle('hidden', key !== tabName);
  });

  const filterBoxes = {
    sql: $('sqlFiltersBox'),
    ddl: $('ddlFiltersBox'),
    model: $('modelFiltersBox'),
    course: $('courseFiltersBox'),
    code: $('codeFiltersBox'),
    wamp: $('wampFiltersBox')
  };
  Object.entries(filterBoxes).forEach(([key, el]) => {
    if (el) el.classList.toggle('hidden', key !== tabName);
  });

  $('tabSqlBtn')?.classList.toggle('active', tabName === 'sql');
  $('tabDdlBtn')?.classList.toggle('active', tabName === 'ddl');
  $('tabModelBtn')?.classList.toggle('active', tabName === 'model');
  $('tabCourseBtn')?.classList.toggle('active', tabName === 'course');
  $('tabWampBtn')?.classList.toggle('active', tabName === 'wamp');

  document.querySelectorAll('#allDomainsNav .domain-btn[data-cdom]').forEach((btn) => {
    btn.classList.toggle('active', tabName === 'code' && btn.dataset.cdom === state.activeCodeDomain);
  });

  $('miniCourseBtn')?.classList.toggle('active', tabName === 'course');
  $('miniSqlBtn')?.classList.toggle('active', tabName === 'sql');
  $('miniCodeBtn')?.classList.toggle('active', tabName === 'code');
  $('miniDdlBtn')?.classList.toggle('active', tabName === 'ddl');
  $('miniModelBtn')?.classList.toggle('active', tabName === 'model');
  $('miniWampBtn')?.classList.toggle('active', tabName === 'wamp');

  if (tabName === 'sql') {
    if (!currentQ || !isSqlCompatibleWithActiveKit(currentQ.solution)) {
      pickSqlQuestion('Local');
    }
    renderSchema();
  } else if (tabName === 'ddl') {
    if (!currentDdl) pickDdlQuestion();
    renderDdlLiveTable();
  } else if (tabName === 'model') {
    renderModelView();
  } else if (tabName === 'course') {
    renderCourseView();
  } else if (tabName === 'code') {
    if (!currentCodeQ) pickCodeQuestion('Local');
    renderCodeReference();
  } else if (tabName === 'wamp') {
    renderWampView();
  }

  syncGenModeControls();
  syncSchemaKitControls();
  syncTimerVisibility();
}

function renderSchema() {
  const body = $('schemaBody');
  if (!body) return;
  const restoreBtn = $('restoreDbBtn');
  if (restoreBtn) {
    restoreBtn.classList.toggle('hidden', !customDbActive);
  }
  if (state.schemaCollapsed) {
    body.innerHTML = `<p style="font-size:.8rem;color:var(--tx2);">Schéma replié. Clique sur <strong>Déplier</strong> pour afficher les tables.</p>`;
    return;
  }

  const sch = rowsToSchema(dbRows);
  body.innerHTML = Object.entries(sch.tables).map(([tName, tbl], idx) => {
    const cls = idx % 3 === 1 ? 'c-mes' : idx % 3 === 2 ? 'c-mnd' : '';
    const isTblCollapsed = Boolean(state.collapsedTables && state.collapsedTables[tName]);
    const colsDesc = (tbl.cols || []).map((c) => `${c} (${tbl.types[c]})`).join(', ');
    const pkHtml = tbl.pk ? `<span class="key-tag">PK: ${escapeHtml(tbl.pk)}</span>` : '';
    const fkHtml = Object.keys(tbl.fk || {}).map((k) => `<span class="key-tag fk">FK: ${escapeHtml(k)}</span>`).join(' ');
    const headers = (tbl.cols || []).map((c) => `<th>${escapeHtml(c)}</th>`).join('');
    const rowsHtml = (tbl.rows || []).map((r) => {
      const tds = (tbl.cols || []).map((c) => {
        const val = r[c];
        if (val === null || val === undefined) return `<td style="color:var(--tx2);">NULL</td>`;
        if (typeof val === 'number') return `<td class="mono" style="color:var(--warn);">${val}</td>`;
        return `<td class="mono" style="color:var(--ok);">'${escapeHtml(val)}'</td>`;
      }).join('');
      return `<tr>${tds}</tr>`;
    }).join('');

    return `
      <div class="tbl-card ${cls}">
        <div class="flex-bt tbl-card-head" data-toggle-tbl="${escapeHtml(tName)}">
          <div class="row">
            <strong>${escapeHtml(tName)}</strong>
            <span class="pill">${(tbl.rows || []).length} lig.</span>
          </div>
          <div class="row">${pkHtml} ${fkHtml} <span style="font-size:.72rem;color:var(--tx2);">${isTblCollapsed ? '▸' : '▾'}</span></div>
        </div>
        ${isTblCollapsed ? '' : `
          <div class="meta mono">${escapeHtml(colsDesc)}</div>
          <div class="tbl-wrap">
            <table>
              <thead><tr>${headers}</tr></thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        `}
      </div>
    `;
  }).join('');

  body.querySelectorAll('[data-toggle-tbl]').forEach((head) => {
    head.addEventListener('click', () => {
      const name = head.dataset.toggleTbl;
      state.collapsedTables[name] = !state.collapsedTables[name];
      saveState();
      renderSchema();
    });
  });
}

function insertAtCursor(textarea, snippet) {
  if (!textarea) return;
  const start = textarea.selectionStart ?? textarea.value.length;
  const end = textarea.selectionEnd ?? textarea.value.length;
  const before = textarea.value.slice(0, start);
  const after = textarea.value.slice(end);
  const needsSpaceBefore = before.length > 0 && !/\s$/.test(before);
  const inserted = `${needsSpaceBefore ? ' ' : ''}${snippet} `;
  const maxLen = textarea.id === 'codeEditor' ? MAX_CODE_LEN : MAX_SQL_LEN;
  textarea.value = `${before}${inserted}${after}`.slice(0, maxLen);
  textarea.focus();
  const pos = Math.min(textarea.value.length, start + inserted.length);
  textarea.setSelectionRange(pos, pos);
}

function renderKeywordBar(containerId, list, targetId) {
  const bar = $(containerId);
  if (!bar) return;
  bar.innerHTML = list.map((kw) => `<button type="button" class="kw" data-kw="${escapeHtml(kw)}">${escapeHtml(kw)}</button>`).join('');
  bar.querySelectorAll('.kw').forEach((btn) => {
    btn.addEventListener('click', () => insertAtCursor($(targetId), btn.dataset.kw));
  });
}

function getFilteredSqlTemplates({ strictFilters = true } = {}) {
  const kitPool = getAllSqlTemplates().filter((q) => isSqlCompatibleWithActiveKit(q.solution));
  const basePool = kitPool.length ? kitPool : getAllSqlTemplates();
  if (!strictFilters) return basePool;

  const exact = basePool.filter((q) => {
    const diffOk = state.diff === 'Toutes' || q.diff === state.diff;
    const conceptOk = state.concept === 'Toutes' || q.concept === state.concept;
    return diffOk && conceptOk;
  });
  if (exact.length) return exact;

  const sameConcept = basePool.filter(
    (q) => state.concept === 'Toutes' || q.concept === state.concept
  );
  return sameConcept.length ? sameConcept : basePool;
}

function displaySqlQuestion(qObj, providerLabel = null) {
  currentQ = qObj;
  if ($('bConcept')) $('bConcept').textContent = qObj.concept || 'SELECT';
  if ($('bDiff')) $('bDiff').textContent = qObj.diff || 'Débutant';
  if ($('bEngine')) {
    $('bEngine').textContent = providerLabel || getDefaultEngineLabel();
  }
  if ($('promptBox')) $('promptBox').textContent = qObj.prompt;
  if ($('hintBox')) {
    $('hintBox').textContent = qObj.hint || 'Vérifie les colonnes et conditions demandées.';
    $('hintBox').classList.add('hidden');
  }
  const solved = state.solvedIds.includes(qObj.id);
  setStatusBadge($('statusLbl'), solved, 'À résoudre', '✅ Déjà résolu');
  if ($('fbBox')) {
    $('fbBox').className = 'hidden';
    $('fbBox').innerHTML = '';
  }
  if (state.ui.examMode && state.activeTab === 'sql') {
    startQuestionTimer();
  }
}

async function generateSqlQuestionWithAI() {
  if (isGeneratingAi) return;
  const mode = normalizeGenMode(state.genMode);
  if (mode === 'local' || !aiAvailable) {
    pickSqlQuestion('Local');
    return;
  }

  const regenBtn = $('regenBtn');
  isGeneratingAi = true;
  if (regenBtn) {
    regenBtn.disabled = true;
    regenBtn.innerHTML = '<span class="spin" style="display:inline-block;">↻</span> Génération IA...';
  }

  const activeTableNames = Object.keys(dbRows || {});
  const activeSchemas = Object.fromEntries(
    activeTableNames.map((t) => {
      const sample = (dbRows[t] && dbRows[t][0]) || {};
      return [t, Object.keys(sample)];
    })
  );

  try {
    const resp = await fetch(`${AI_API_BASE}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'sql',
        diff: state.diff,
        concept: state.concept,
        schemaKit: state.schemaKit,
        tables: activeTableNames,
        schemas: activeSchemas,
        mode
      })
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data.error || `HTTP ${resp.status}`);
    }
    const item = data.exercise || data.question || data;
    const solSql = String(item?.solution || '').trim();
    const validForKit =
      Boolean(item?.prompt) &&
      Boolean(solSql) &&
      isSqlCompatibleWithActiveKit(solSql) &&
      Boolean(evalSelect(solSql, dbRows));

    if (!validForKit) {
      throw new Error('Requête IA incompatible avec le kit actif');
    }

    const providerTag = data.provider === 'gemini'
      ? '✨ Gemini'
      : data.provider === 'cloudflare'
        ? '☁️ Workers AI'
        : '✨ IA Hybride';

    displaySqlQuestion({
      id: item.id || `ai-sql-${Date.now()}`,
      concept: item.concept || (state.concept !== 'Toutes' ? state.concept : 'SELECT'),
      diff: item.diff || (state.diff !== 'Toutes' ? state.diff : 'Intermédiaire'),
      prompt: item.prompt,
      hint: item.hint || 'Observe bien les colonnes du schéma à droite.',
      solution: solSql,
      explanation: item.explanation || `Question générée (${providerTag}) pour le kit ${state.schemaKit}.`,
      xp: Number(item.xp || 30)
    }, providerTag);
  } catch (err) {
    pickSqlQuestion('Local (repli)');
    showAlert(
      mode === 'gemini'
        ? `Gemini indisponible ou hors-kit (${err?.message || 'erreur'}) — repli sur le catalogue du kit actif.`
        : `Service IA indisponible ou hors-kit (${err?.message || 'erreur'}) — repli sur le catalogue du kit actif.`
    );
  } finally {
    isGeneratingAi = false;
    if (regenBtn) {
      regenBtn.disabled = false;
      regenBtn.innerHTML = '🔄 Régénérer une question';
    }
  }
}

function pickSqlQuestion(label = 'Local') {
  const pool = getFilteredSqlTemplates({ strictFilters: true });
  const candidates = pool.filter((item) => !currentQ || item.id !== currentQ.id);
  const list = candidates.length ? candidates : pool;
  const picked = list[Math.floor(Math.random() * list.length)];
  displaySqlQuestion(picked, label);
}

function renderSelectResultHtml(res) {
  if (!res) return '';
  if (res.kind === 'scalar') {
    return `<div class="res-box"><div class="res-head"><span>${escapeHtml(res.label)}</span></div><span class="scalar-pill">${escapeHtml(res.value)}</span></div>`;
  }
  const cols = res.cols || [];
  const rows = res.rows || [];
  return `
    <div class="res-box">
      <div class="res-head"><span>Résultat (${rows.length} ligne(s))</span></div>
      <div class="tbl-wrap">
        <table>
          <thead><tr>${cols.map((c) => `<th>${escapeHtml(c)}</th>`).join('')}</tr></thead>
          <tbody>
            ${rows.map((r) => `<tr>${cols.map((c) => `<td class="mono">${escapeHtml(r[c] ?? 'NULL')}</td>`).join('')}</tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function handleValidateSql() {
  if (!currentQ) return;
  const editor = $('editor');
  const fb = $('fbBox');
  if (!editor || !fb) return;

  const userSql = editor.value.trim();
  if (!userSql) {
    fb.className = 'fb ko';
    fb.classList.remove('hidden');
    fb.innerHTML = `<strong>⚠️ Écris une requête SQL avant de valider.</strong>`;
    return;
  }

  const execRes = evalSelect(userSql, dbRows);
  const isMatch = sameSelectResult(userSql, currentQ.solution, dbRows);
  const firstTime = !state.solvedIds.includes(currentQ.id);
  const bonus = state.ui.examMode && timerLeft > 0 ? 10 : 0;
  const gained = isMatch ? (firstTime ? (currentQ.xp || 25) + bonus : 5) : 0;

  if (isMatch && firstTime) {
    state.solvedIds.push(currentQ.id);
    setStatusBadge($('statusLbl'), true, 'À résoudre', '✅ Déjà résolu');
  }
  awardPoints(gained, isMatch);

  fb.className = `fb ${isMatch ? 'ok' : 'ko'}`;
  fb.classList.remove('hidden');
  fb.innerHTML = `
    <div class="flex-bt">
      <strong>${isMatch ? '✅ Requête validée !' : '❌ Résultat différent de l’attendu'}</strong>
      ${isMatch ? `<span class="pill ai">+${gained} XP</span>` : ''}
    </div>
    <p class="res-note">${escapeHtml(currentQ.explanation || '')}</p>
    ${execRes ? renderSelectResultHtml(execRes) : `<p class="res-note">Vérifie la syntaxe SQL de ta requête.</p>`}
  `;
}

function handleShowSqlSolution() {
  if (!currentQ || !$('fbBox')) return;
  $('fbBox').className = 'fb info';
  $('fbBox').classList.remove('hidden');
  $('fbBox').innerHTML = `
    <strong>💡 Solution de référence</strong>
    <pre class="sol-pre">${highlightSqlTokens(currentQ.solution || '')}</pre>
    <p class="res-note">${escapeHtml(currentQ.explanation || '')}</p>
  `;
}

function isDdlCompatibleWithActiveKit(ex) {
  if (!ex || /^\s*CREATE\s+TABLE\b/i.test(String(ex.solution || ''))) return true;
  return isSqlCompatibleWithActiveKit(ex.solution);
}

function getFilteredDdlExercises() {
  const kitPool = DDL_EXERCISES.filter(isDdlCompatibleWithActiveKit);
  const basePool = kitPool.length ? kitPool : DDL_EXERCISES;
  if (state.ddlCat === 'Toutes') return basePool;
  const byCat = basePool.filter((ex) => ex.cat === state.ddlCat);
  return byCat.length ? byCat : basePool;
}

function pickDdlQuestion() {
  const pool = getFilteredDdlExercises();
  const candidates = pool.filter((ex) => !currentDdl || ex.id !== currentDdl.id);
  const list = candidates.length ? candidates : pool;
  currentDdl = list[Math.floor(Math.random() * list.length)];

  if ($('ddlCatPill')) $('ddlCatPill').textContent = currentDdl.cat;
  if ($('ddlDiffPill')) $('ddlDiffPill').textContent = currentDdl.diff;
  if ($('ddlPrompt')) $('ddlPrompt').textContent = currentDdl.prompt;
  if ($('ddlHintBox')) {
    $('ddlHintBox').textContent = currentDdl.hint;
    $('ddlHintBox').classList.add('hidden');
  }
  const done = state.solvedDdlIds.includes(currentDdl.id);
  setStatusBadge($('ddlStatusLbl'), done, 'À exécuter', '✅ Déjà validé');
  if ($('ddlFbBox')) {
    $('ddlFbBox').className = 'hidden';
    $('ddlFbBox').innerHTML = '';
  }
  renderDdlLiveTable(null);
}

function renderDdlLiveTable(dmlRes = null) {
  if ($('ddlStateTag')) {
    $('ddlStateTag').textContent = dmlRes ? 'Après simulation' : 'État courant';
    $('ddlStateTag').className = dmlRes ? 'pill ai' : 'pill';
  }
  if ($('ddlTableDesc')) {
    $('ddlTableDesc').textContent = dmlRes
      ? dmlRes.summary
      : `Tables actives (${Object.keys(dbRows).length}) : ${Object.keys(dbRows).join(', ')}.`;
  }
  const wrap = $('ddlLiveTableWrap');
  if (!wrap) return;
  const targetTable = currentDdl ? extractReferencedTables(currentDdl.solution)[0] : null;
  const rows = dmlRes?.rows || (targetTable && dbRows[targetTable]) || dbRows.achat || Object.values(dbRows)[0] || [];
  const cols = rows.length ? Object.keys(rows[0]) : ['id', 'client', 'tarif', 'date'];
  wrap.innerHTML = `
    <table>
      <thead><tr>${cols.map((c) => `<th>${escapeHtml(c)}</th>`).join('')}</tr></thead>
      <tbody>
        ${rows.map((r) => `<tr>${cols.map((c) => `<td class="mono">${escapeHtml(r[c] ?? 'NULL')}</td>`).join('')}</tr>`).join('')}
      </tbody>
    </table>
  `;
}

function handleValidateDdl() {
  if (!currentDdl || !$('ddlEditor') || !$('ddlFbBox')) return;
  const raw = $('ddlEditor').value.trim();
  if (!raw) {
    $('ddlFbBox').className = 'fb ko';
    $('ddlFbBox').classList.remove('hidden');
    $('ddlFbBox').innerHTML = `<strong>⚠️ Saisis une instruction SQL avant de valider.</strong>`;
    return;
  }

  let ok = false;
  let dmlRes = null;
  if (/^\s*CREATE\s+TABLE\b/i.test(raw)) {
    ok = /CREATE\s+TABLE\s+Projet/i.test(raw) && /PRIMARY\s+KEY/i.test(raw);
  } else {
    dmlRes = evalDML(raw, dbRows);
    ok = Boolean(dmlRes) && sameDmlResult(raw, currentDdl.solution, dbRows);
  }

  const first = !state.solvedDdlIds.includes(currentDdl.id);
  const pts = ok ? (first ? (currentDdl.xp || 30) : 5) : 0;

  if (ok && first) {
    state.solvedDdlIds.push(currentDdl.id);
    setStatusBadge($('ddlStatusLbl'), true, 'À exécuter', '✅ Déjà validé');
  }
  awardPoints(pts, ok);
  renderDdlLiveTable(dmlRes);

  $('ddlFbBox').className = `fb ${ok ? 'ok' : 'ko'}`;
  $('ddlFbBox').classList.remove('hidden');
  $('ddlFbBox').innerHTML = `
    <div class="flex-bt">
      <strong>${ok ? '✅ Instruction validée !' : '❌ Résultat ou syntaxe non conforme'}</strong>
      ${ok ? `<span class="pill ai">+${pts} XP</span>` : ''}
    </div>
    <p class="res-note">${escapeHtml(currentDdl.explanation || '')}</p>
  `;
}

function populateScenarioSelect() {
  const sel = $('scenarioSel');
  if (!sel) return;
  sel.innerHTML = MODEL_SCENARIOS.map((sc) => `<option value="${escapeHtml(sc.id)}">${escapeHtml(sc.title)}</option>`).join('');
  sel.value = state.scenarioId;
}

function getActiveScenario() {
  return MODEL_SCENARIOS.find((s) => s.id === state.scenarioId) || MODEL_SCENARIOS[0];
}

function renderBadges() {
  const list = $('badgeList');
  const count = $('badgeCount');
  if (!list) return;
  const unlocked = state.badges || [];
  if (count) count.textContent = `${unlocked.length} / ${BADGES.length}`;
  list.innerHTML = BADGES.map((b) => {
    const isOk = unlocked.includes(b.id);
    return `<span class="bdg ${isOk ? 'unlocked' : ''}" title="${escapeHtml(b.desc)}">${isOk ? '🏅' : '🔒'} ${escapeHtml(b.name)}</span>`;
  }).join('');
}

function renderMcdSvg(sc) {
  const box = $('mcdSvgBox');
  if (!box) return;
  const e1 = sc.mcd.entities[0];
  const e2 = sc.mcd.entities[1];
  const rel = sc.mcd.relation;
  box.innerHTML = `
    <svg viewBox="0 0 560 175" role="img" aria-label="Diagramme MCD">
      <rect x="18" y="24" width="165" height="125" rx="8" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/>
      <line x1="18" y1="54" x2="183" y2="54" stroke="#38bdf8" stroke-width="1.5"/>
      <text x="100" y="43" text-anchor="middle" fill="#38bdf8" font-size="13" font-weight="bold">${escapeHtml(e1.name)}</text>
      ${e1.attrs.map((a, idx) => `<text x="28" y="${74 + idx * 20}" fill="${idx === 0 ? '#fbbf24' : '#e2e8f0'}" font-size="11">${escapeHtml(a)}</text>`).join('')}

      <line x1="183" y1="86" x2="235" y2="86" stroke="#94a3b8" stroke-width="2"/>
      <text x="208" y="76" text-anchor="middle" fill="#cbd5e1" font-size="11">${escapeHtml(rel.card1)}</text>

      <polygon points="280,46 335,86 280,126 225,86" fill="#1e1b4b" stroke="#818cf8" stroke-width="2"/>
      <text x="280" y="90" text-anchor="middle" fill="#c7d2fe" font-size="12" font-weight="bold">${escapeHtml(rel.name)}</text>

      <line x1="335" y1="86" x2="385" y2="86" stroke="#94a3b8" stroke-width="2"/>
      <text x="360" y="76" text-anchor="middle" fill="#cbd5e1" font-size="11">${escapeHtml(rel.card2)}</text>

      <rect x="385" y="24" width="157" height="125" rx="8" fill="#0f172a" stroke="#4ade80" stroke-width="2"/>
      <line x1="385" y1="54" x2="542" y2="54" stroke="#4ade80" stroke-width="1.5"/>
      <text x="463" y="43" text-anchor="middle" fill="#4ade80" font-size="13" font-weight="bold">${escapeHtml(e2.name)}</text>
      ${e2.attrs.map((a, idx) => `<text x="395" y="${74 + idx * 20}" fill="${idx === 0 ? '#fbbf24' : '#e2e8f0'}" font-size="11">${escapeHtml(a)}</text>`).join('')}
    </svg>
  `;
}

function renderModelView() {
  const sc = getActiveScenario();
  if ($('mThemeTag')) $('mThemeTag').textContent = sc.theme;
  if ($('mBrief')) $('mBrief').textContent = sc.brief;
  renderMcdSvg(sc);
  renderBadges();

  const step = state.modelStep || 1;
  [$('st1'), $('st2'), $('st3')].forEach((el, idx) => {
    if (!el) return;
    const sNum = idx + 1;
    el.classList.toggle('active', sNum === step);
    el.classList.toggle('done', sNum < step);
  });

  const container = $('mStepContainer');
  if (!container) return;

  if (step === 1) {
    container.innerHTML = `
      ${sc.step1Questions.map((q, i) => {
        const picked = state.mStep1Answers[i];
        return `
          <div class="card-q">
            <strong>${i + 1}. ${escapeHtml(q.q)}</strong>
            <div class="opt-row">
              ${q.options.map((opt, oIdx) => `
                <button type="button" class="opt-btn ${picked === oIdx ? 'sel' : ''}" data-qidx="${i}" data-oidx="${oIdx}">${escapeHtml(opt)}</button>
              `).join('')}
            </div>
          </div>
        `;
      }).join('')}
      <button type="button" id="checkStep1Btn" class="btn btn-primary">Valider l'étape 1 →</button>
    `;

    container.querySelectorAll('.opt-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.mStep1Answers[Number(btn.dataset.qidx)] = Number(btn.dataset.oidx);
        saveState();
        renderModelView();
      });
    });

    $('checkStep1Btn')?.addEventListener('click', () => {
      const allGood = sc.step1Questions.every((q, i) => state.mStep1Answers[i] === q.answer);
      const fb = $('mFbBox');
      if (!allGood) {
        if (fb) {
          fb.className = 'fb ko';
          fb.classList.remove('hidden');
          fb.innerHTML = `<strong>❌ Vérifie les cardinalités et clés étrangères.</strong>`;
        }
        awardPoints(0, false);
        return;
      }
      if (!state.badges.includes('mcd_pro')) state.badges.push('mcd_pro');
      awardPoints(25, true);
      state.modelStep = 2;
      saveState();
      renderModelView();
    });
  } else if (step === 2) {
    container.innerHTML = `
      <div class="card-q">
        <p style="font-size:.84rem;color:var(--tx2);margin-bottom:8px;">Rédige le MLD relationnel attendu :</p>
        <div class="mld-line">${escapeHtml(sc.mldHint)}</div>
        <textarea id="mldInput" style="min-height:110px;" placeholder="Écris les relations du MLD...">${escapeHtml(state.mStep2Text || '')}</textarea>
      </div>
      <div class="row">
        <button type="button" id="backStep1Btn" class="btn">← Étape 1</button>
        <button type="button" id="checkStep2Btn" class="btn btn-primary">Valider le MLD →</button>
      </div>
    `;
    $('backStep1Btn')?.addEventListener('click', () => {
      state.modelStep = 1;
      saveState();
      renderModelView();
    });
    $('checkStep2Btn')?.addEventListener('click', () => {
      const txt = ($('mldInput')?.value || '').trim();
      state.mStep2Text = txt;
      const ok = txt.length >= 12;
      awardPoints(ok ? 25 : 0, ok);
      if (ok) {
        if (!state.badges.includes('mld_architect')) state.badges.push('mld_architect');
        state.modelStep = 3;
      }
      saveState();
      renderModelView();
    });
  } else {
    container.innerHTML = `
      <div class="card-q">
        <p style="font-size:.84rem;color:var(--tx2);margin-bottom:8px;">Écris les instructions <span class="mono">CREATE TABLE</span> correspondant au MLD :</p>
        <textarea id="mSqlInput" style="min-height:140px;" placeholder="CREATE TABLE ...">${escapeHtml(state.mStep3Text || sc.sqlStarter || '')}</textarea>
      </div>
      <div class="row">
        <button type="button" id="backStep2Btn" class="btn">← Étape 2</button>
        <button type="button" id="checkStep3Btn" class="btn btn-ok">Terminer le scénario ✅</button>
      </div>
    `;
    $('backStep2Btn')?.addEventListener('click', () => {
      state.modelStep = 2;
      saveState();
      renderModelView();
    });
    $('checkStep3Btn')?.addEventListener('click', () => {
      const sqlTxt = ($('mSqlInput')?.value || '').trim();
      state.mStep3Text = sqlTxt;
      const ok = /CREATE\s+TABLE/i.test(sqlTxt);
      awardPoints(ok ? 35 : 0, ok);
      if (ok && !state.badges.includes('ddl_builder')) state.badges.push('ddl_builder');
      saveState();
      const fb = $('mFbBox');
      if (fb) {
        fb.className = `fb ${ok ? 'ok' : 'ko'}`;
        fb.classList.remove('hidden');
        fb.innerHTML = ok
          ? `<strong>🏆 Scénario complété !</strong> Tu peux passer au scénario suivant dans la barre latérale.`
          : `<strong>❌ Ajoute au moins une instruction CREATE TABLE valide.</strong>`;
      }
      renderBadges();
    });
  }
}

function renderCourseView() {
  const box = $('courseCardsBox');
  if (!box) return;
  const lvl = state.courseLevel || 'Débutant';
  const dom = state.courseDomain || 'ALL';

  if ($('courseLvlSel')) $('courseLvlSel').value = lvl;
  if ($('courseDomainSel')) $('courseDomainSel').value = dom;
  if ($('courseTopDomSel')) $('courseTopDomSel').value = dom;

  document.querySelectorAll('.lvl-btn[data-clvl]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.clvl === lvl);
  });

  const filtered = COURSE_LESSONS.filter((l) => {
    const domOk = dom === 'ALL' || l.domain === dom;
    const lvlOk = !l.level || l.level === lvl;
    return domOk && lvlOk;
  });

  const items = filtered.length ? filtered : COURSE_LESSONS.filter((l) => dom === 'ALL' || l.domain === dom);

  box.innerHTML = `
    <div class="course-grid">
      ${items.map((les) => `
        <article class="lesson-card">
          <div class="flex-bt">
            <span class="pill">${escapeHtml(les.domainLabel || les.domain)}</span>
            <span class="pill ai">${escapeHtml(les.level || lvl)}</span>
          </div>
          <strong style="font-size:1rem;">${escapeHtml(les.title)}</strong>
          <p style="font-size:.84rem;color:var(--tx2);margin:0;">${escapeHtml(les.summary || '')}</p>
          ${(les.points || []).map((pt) => `<div class="lesson-point">${escapeHtml(pt)}</div>`).join('')}
          ${les.codeExample ? `<pre class="sol-pre"><code>${escapeHtml(les.codeExample)}</code></pre>` : ''}
        </article>
      `).join('')}
    </div>
  `;
}

function getFilteredCodeTemplates() {
  return CODE_TEMPLATES.filter((t) => {
    const domOk = t.domain === state.activeCodeDomain;
    const diffOk = state.codeDiff === 'Toutes' || t.diff === state.codeDiff;
    return domOk && diffOk;
  });
}

function displayCodeQuestion(qObj, providerLabel = null) {
  currentCodeQ = qObj;
  const domMeta = CODE_DOMAINS[state.activeCodeDomain] || { label: state.activeCodeDomain };
  if ($('cDomPill')) $('cDomPill').textContent = domMeta.label;
  if ($('cDiffPill')) $('cDiffPill').textContent = qObj.diff || 'Débutant';
  if ($('cEnginePill')) {
    $('cEnginePill').textContent = providerLabel || getDefaultEngineLabel();
  }
  if ($('codePromptBox')) $('codePromptBox').textContent = qObj.prompt;
  if ($('codeHintBox')) {
    $('codeHintBox').textContent = qObj.hint || 'Appuie-toi sur le mémo de droite.';
    $('codeHintBox').classList.add('hidden');
  }
  const done = state.solvedCodeIds.includes(qObj.id);
  setStatusBadge($('codeStatusLbl'), done, 'À résoudre', '✅ Déjà validé');
  if ($('codeFbBox')) {
    $('codeFbBox').className = 'hidden';
    $('codeFbBox').innerHTML = '';
  }

  renderKeywordBar('codeKwBar', CODE_KEYWORDS_BY_DOMAIN[state.activeCodeDomain] || ['function', 'return'], 'codeEditor');
  renderCodeReference();
}

async function generateCodeQuestionWithAI() {
  if (isGeneratingAi) return;
  const mode = normalizeGenMode(state.genMode);
  if (mode === 'local' || !aiAvailable) {
    pickCodeQuestion('Local');
    return;
  }

  const regenBtn = $('regenCodeBtn');
  isGeneratingAi = true;
  if (regenBtn) {
    regenBtn.disabled = true;
    regenBtn.innerHTML = '<span class="spin" style="display:inline-block;">↻</span> Génération IA...';
  }

  try {
    const resp = await fetch(`${AI_API_BASE}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'code',
        domain: state.activeCodeDomain,
        diff: state.codeDiff,
        mode
      })
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data.error || `HTTP ${resp.status}`);
    }
    const item = data.exercise || data.question || data;
    if (!item || !item.prompt || !item.solution) {
      throw new Error('Réponse IA incomplète');
    }
    const providerTag = data.provider === 'gemini'
      ? '✨ Gemini'
      : data.provider === 'cloudflare'
        ? '☁️ Workers AI'
        : '✨ IA Hybride';

    displayCodeQuestion({
      id: item.id || `ai-code-${Date.now()}`,
      domain: state.activeCodeDomain,
      diff: item.diff || (state.codeDiff !== 'Toutes' ? state.codeDiff : 'Intermédiaire'),
      prompt: item.prompt,
      hint: item.hint || 'Consulte le mémo à droite pour la syntaxe.',
      requiredTokens: Array.isArray(item.requiredTokens) ? item.requiredTokens : [],
      solution: item.solution,
      memo: item.memo || '',
      explanation: item.explanation || `Exercice généré (${providerTag}).`,
      xp: Number(item.xp || 30)
    }, providerTag);
  } catch (err) {
    pickCodeQuestion('Local (repli)');
    showAlert(
      mode === 'gemini'
        ? `Gemini indisponible (${err?.message || 'erreur'}) — repli sur le catalogue local.`
        : `Service IA indisponible (${err?.message || 'erreur'}) — repli sur le catalogue local.`
    );
  } finally {
    isGeneratingAi = false;
    if (regenBtn) {
      regenBtn.disabled = false;
      regenBtn.innerHTML = '🔄 Régénérer une question';
    }
  }
}

function pickCodeQuestion(label = 'Local') {
  const pool = getFilteredCodeTemplates();
  const domainFallback = CODE_TEMPLATES.filter((t) => t.domain === state.activeCodeDomain);
  const list = pool.length ? pool : (domainFallback.length ? domainFallback : CODE_TEMPLATES);
  const candidates = list.filter((item) => !currentCodeQ || item.id !== currentCodeQ.id);
  const picked = (candidates.length ? candidates : list)[Math.floor(Math.random() * (candidates.length ? candidates.length : list.length))];
  displayCodeQuestion(picked, label);
}

function renderCodeReference() {
  const refBody = $('codeRefBody');
  if (!refBody) return;
  const domMeta = CODE_DOMAINS[state.activeCodeDomain] || {};
  if ($('codeRefTitle')) $('codeRefTitle').textContent = `📘 Mémo — ${domMeta.label || state.activeCodeDomain}`;
  refBody.innerHTML = `
    <p style="font-size:.84rem;color:var(--tx2);margin-top:0;">${escapeHtml(domMeta.desc || 'Atelier pratique de programmation.')}</p>
    ${currentCodeQ && currentCodeQ.memo ? `<pre class="sol-pre"><code>${escapeHtml(currentCodeQ.memo)}</code></pre>` : ''}
  `;
}

function handleValidateCode() {
  if (!currentCodeQ || !$('codeEditor') || !$('codeFbBox')) return;
  const code = $('codeEditor').value.trim();
  if (!code) {
    $('codeFbBox').className = 'fb ko';
    $('codeFbBox').classList.remove('hidden');
    $('codeFbBox').innerHTML = `<strong>⚠️ Écris du code avant de valider.</strong>`;
    return;
  }
  const upper = code.toUpperCase();
  const required = currentCodeQ.requiredTokens || [];
  const missing = required.filter((tok) => !upper.includes(tok.toUpperCase()));
  const ok = missing.length === 0 && code.length >= 10;
  const first = !state.solvedCodeIds.includes(currentCodeQ.id);
  const pts = ok ? (first ? (currentCodeQ.xp || 25) : 5) : 0;

  if (ok && first) {
    state.solvedCodeIds.push(currentCodeQ.id);
    setStatusBadge($('codeStatusLbl'), true, 'À résoudre', '✅ Déjà validé');
  }
  awardPoints(pts, ok);

  $('codeFbBox').className = `fb ${ok ? 'ok' : 'ko'}`;
  $('codeFbBox').classList.remove('hidden');
  $('codeFbBox').innerHTML = `
    <div class="flex-bt">
      <strong>${ok ? '✅ Code validé !' : '❌ Éléments manquants'}</strong>
      ${ok ? `<span class="pill ai">+${pts} XP</span>` : ''}
    </div>
    <p class="res-note">${ok ? escapeHtml(currentCodeQ.explanation || '') : `Vérifie la présence de : ${escapeHtml(missing.join(', '))}`}</p>
  `;
}

function handleShowCodeSolution() {
  if (!currentCodeQ || !$('codeFbBox')) return;
  $('codeFbBox').className = 'fb info';
  $('codeFbBox').classList.remove('hidden');
  $('codeFbBox').innerHTML = `
    <strong>💡 Exemple de solution</strong>
    <pre class="sol-pre"><code>${escapeHtml(currentCodeQ.solution || '')}</code></pre>
    <p class="res-note">${escapeHtml(currentCodeQ.explanation || '')}</p>
  `;
}

function getActiveWampDb() {
  const dbs = state.wamp.databases;
  if (!dbs[state.wamp.activeDb]) {
    state.wamp.activeDb = Object.keys(dbs)[0];
  }
  return dbs[state.wamp.activeDb];
}

function renderWampView() {
  const wamp = state.wamp;
  const db = getActiveWampDb();
  const dbNames = Object.keys(wamp.databases);

  if ($('wampMainLed')) $('wampMainLed').classList.toggle('warn', !wamp.running);
  if ($('sbWampLed')) $('sbWampLed').classList.toggle('warn', !wamp.running);
  if ($('sbWampDbLbl')) $('sbWampDbLbl').textContent = wamp.activeDb;
  if ($('wampDbCount')) $('wampDbCount').textContent = String(dbNames.length);
  if ($('pmaActiveDbPill')) $('pmaActiveDbPill').textContent = `BDD: ${wamp.activeDb}`;
  if ($('pmaActiveTblPill')) {
    if (wamp.activeTable && db.tables[wamp.activeTable]) {
      $('pmaActiveTblPill').textContent = `Table: ${wamp.activeTable}`;
      $('pmaActiveTblPill').classList.remove('hidden');
    } else {
      $('pmaActiveTblPill').classList.add('hidden');
    }
  }

  if ($('pmaTree')) {
    $('pmaTree').innerHTML = dbNames.map((dName) => {
      const isAct = dName === wamp.activeDb;
      const tNames = Object.keys(wamp.databases[dName].tables || {});
      return `
        <div>
          <div class="pma-tree-item ${isAct ? 'active' : ''}" data-wampdb="${escapeHtml(dName)}">
            <span>🗄️ <span class="mono">${escapeHtml(dName)}</span></span>
            <span class="pill">${tNames.length}</span>
          </div>
          ${isAct ? `
            <div class="pma-sub">
              ${tNames.map((t) => `
                <div class="pma-tree-item ${wamp.activeTable === t ? 'active' : ''}" data-wamptbl="${escapeHtml(t)}">
                  <span>📄 <span class="mono">${escapeHtml(t)}</span></span>
                </div>
              `).join('')}
            </div>
          ` : ''}
        </div>
      `;
    }).join('');

    $('pmaTree').querySelectorAll('[data-wampdb]').forEach((el) => {
      el.addEventListener('click', () => {
        wamp.activeDb = el.dataset.wampdb;
        const firstTbl = Object.keys(wamp.databases[wamp.activeDb].tables || {})[0] || '';
        wamp.activeTable = firstTbl;
        saveState();
        renderWampView();
      });
    });

    $('pmaTree').querySelectorAll('[data-wamptbl]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        wamp.activeTable = el.dataset.wamptbl;
        wamp.activeTab = 'browse';
        saveState();
        renderWampView();
      });
    });
  }

  document.querySelectorAll('.pma-tab').forEach((t) => {
    t.classList.toggle('active', t.dataset.pmatab === wamp.activeTab);
  });

  renderPmaPanel(db);
}

function renderPmaPanel(db) {
  const panel = $('pmaPanel');
  if (!panel) return;
  const tab = state.wamp.activeTab || 'overview';
  const tblNames = Object.keys(db.tables || {});
  const curTbl = db.tables[state.wamp.activeTable] || db.tables[tblNames[0]];

  if (tab === 'overview') {
    panel.innerHTML = `
      <div class="tbl-wrap" style="margin-bottom:14px;">
        <table>
          <thead><tr><th>Table</th><th>Clé primaire</th><th>Colonnes</th><th>Lignes</th></tr></thead>
          <tbody>
            ${tblNames.map((t) => {
              const info = db.tables[t];
              return `<tr>
                <td class="mono"><strong>${escapeHtml(t)}</strong></td>
                <td class="mono">${escapeHtml(info.pk || '—')}</td>
                <td class="mono">${escapeHtml((info.cols || []).join(', '))}</td>
                <td>${(info.rows || []).length}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
      <div class="card" style="background:var(--elev);">
        <strong style="font-size:.9rem;">➕ Créer une nouvelle table dans <span class="mono">${escapeHtml(state.wamp.activeDb)}</span></strong>
        <div class="row" style="margin-top:8px;">
          <input type="text" id="newTblName" class="wamp-in" placeholder="Nom de la table (ex: produit)" style="max-width:240px;">
          <input type="text" id="newTblCols" class="wamp-in" placeholder="Colonnes séparées par virgule (ex: id, nom, prix)" style="max-width:340px;">
          <button type="button" id="createTblBtn" class="btn btn-ok">Créer la table</button>
        </div>
      </div>
    `;
    $('createTblBtn')?.addEventListener('click', () => {
      const tName = ($('newTblName')?.value || '').trim().replace(/[^a-zA-Z0-9_]/g, '_');
      const colsRaw = ($('newTblCols')?.value || '').split(',').map((s) => s.trim()).filter(Boolean);
      if (!tName || !colsRaw.length) return;
      db.tables[tName] = {
        cols: colsRaw,
        types: Object.fromEntries(colsRaw.map((c, idx) => [c, idx === 0 ? 'NUMBER' : 'TEXT'])),
        pk: colsRaw[0],
        fk: {},
        rows: []
      };
      state.wamp.activeTable = tName;
      saveState();
      renderWampView();
    });
  } else if (tab === 'browse' && curTbl) {
    panel.innerHTML = `
      <div class="tbl-wrap">
        <table>
          <thead><tr>${curTbl.cols.map((c) => `<th>${escapeHtml(c)}</th>`).join('')}</tr></thead>
          <tbody>
            ${(curTbl.rows || []).map((r) => `<tr>${curTbl.cols.map((c) => `<td class="mono">${escapeHtml(r[c] ?? 'NULL')}</td>`).join('')}</tr>`).join('')}
          </tbody>
        </table>
      </div>
    `;
  } else if (tab === 'structure' && curTbl) {
    panel.innerHTML = `
      <div class="tbl-wrap">
        <table>
          <thead><tr><th>Colonne</th><th>Type</th><th>Clé</th></tr></thead>
          <tbody>
            ${curTbl.cols.map((c) => {
              const isPk = curTbl.pk === c;
              const fkRef = curTbl.fk && curTbl.fk[c];
              return `<tr>
                <td class="mono"><strong>${escapeHtml(c)}</strong></td>
                <td class="mono">${escapeHtml((curTbl.types && curTbl.types[c]) || 'TEXT')}</td>
                <td>${isPk ? '<span class="key-tag">PRIMARY</span>' : fkRef ? `<span class="key-tag fk">FK → ${escapeHtml(fkRef)}</span>` : '—'}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  } else if (tab === 'insert' && curTbl) {
    panel.innerHTML = `
      <div class="row" style="flex-direction:column;align-items:stretch;gap:8px;">
        ${curTbl.cols.map((c) => `
          <label style="display:flex;align-items:center;gap:10px;font-size:.82rem;">
            <span class="mono" style="min-width:120px;">${escapeHtml(c)}</span>
            <input type="text" class="wamp-in pma-ins-val" data-col="${escapeHtml(c)}" placeholder="Valeur pour ${escapeHtml(c)}">
          </label>
        `).join('')}
        <div class="row" style="margin-top:6px;">
          <button type="button" id="pmaInsertSubmit" class="btn btn-ok">Insérer la ligne</button>
        </div>
      </div>
    `;
    $('pmaInsertSubmit')?.addEventListener('click', () => {
      const newRow = {};
      panel.querySelectorAll('.pma-ins-val').forEach((inp) => {
        const val = inp.value.trim();
        newRow[inp.dataset.col] = val === '' ? null : (/^-?\d+(\.\d+)?$/.test(val) ? Number(val) : val);
      });
      curTbl.rows.push(newRow);
      state.wamp.activeTab = 'browse';
      saveState();
      renderWampView();
    });
  } else {
    const defaultTbl = curTbl ? Object.keys(db.tables).find((k) => db.tables[k] === curTbl) || 'employer' : 'employer';
    panel.innerHTML = `
      <textarea id="pmaSqlArea" style="min-height:120px;">SELECT * FROM ${escapeHtml(defaultTbl)};</textarea>
      <div class="row" style="margin-top:8px;">
        <button type="button" id="pmaRunSqlBtn" class="btn btn-primary">Exécuter</button>
      </div>
      <div id="pmaSqlOut" style="margin-top:10px;"></div>
    `;
    $('pmaRunSqlBtn')?.addEventListener('click', () => {
      const out = $('pmaSqlOut');
      const sqlTxt = ($('pmaSqlArea')?.value || '').trim();
      if (!out) return;
      const localRows = Object.fromEntries(
        Object.entries(db.tables || {}).map(([k, v]) => [k.toLowerCase(), v.rows || []])
      );
      const selRes = evalSelect(sqlTxt, localRows);
      if (selRes) {
        out.innerHTML = renderSelectResultHtml(selRes);
      } else {
        out.innerHTML = `<div class="fb info">Requête traitée sur la base <span class="mono">${escapeHtml(state.wamp.activeDb)}</span>.</div>`;
      }
    });
  }
}

function exportSqlDump() {
  const db = getActiveWampDb();
  const lines = [`-- Dump SQL IQ Lab (${state.wamp.activeDb})`, ''];
  Object.entries(db.tables || {}).forEach(([tName, tbl]) => {
    lines.push(`CREATE TABLE ${tName} (`);
    lines.push((tbl.cols || []).map((c) => `  ${c} ${tbl.types?.[c] === 'NUMBER' ? 'DECIMAL(10,2)' : 'VARCHAR(100)'}${tbl.pk === c ? ' PRIMARY KEY' : ''}`).join(',\n'));
    lines.push(');\n');
    (tbl.rows || []).forEach((r) => {
      const vals = (tbl.cols || []).map((c) => {
        const v = r[c];
        if (v === null || v === undefined) return 'NULL';
        return typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`;
      }).join(', ');
      lines.push(`INSERT INTO ${tName} (${(tbl.cols || []).join(', ')}) VALUES (${vals});`);
    });
    lines.push('');
  });

  const blob = new Blob([lines.join('\n')], { type: 'application/sql;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${state.wamp.activeDb}.sql`;
  a.click();
  URL.revokeObjectURL(url);
}

async function checkAiConnection() {
  const statusEl = $('apiStatus');
  if (statusEl) statusEl.textContent = 'Vérification du service IA hybride en cours...';
  try {
    const resp = await fetch(`${AI_API_BASE}/api/health`, { method: 'GET' });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    aiProviders = {
      gemini: Boolean(data.providers?.gemini),
      cloudflare: Boolean(data.providers?.cloudflare)
    };
    aiAvailable = data.status === 'ok' && (aiProviders.gemini || aiProviders.cloudflare);

    if (statusEl) {
      const activeList = [
        aiProviders.gemini ? 'Gemini' : null,
        aiProviders.cloudflare ? 'Cloudflare Workers AI' : null
      ].filter(Boolean).join(' + ');
      statusEl.textContent = aiAvailable
        ? `✅ Worker joignable : ${activeList} actifs (+ moteur SQL local).`
        : '⚠️ Worker joignable mais aucun fournisseur IA actif — moteur local utilisé.';
    }
  } catch {
    aiAvailable = false;
    aiProviders = { gemini: false, cloudflare: false };
    if (statusEl) {
      statusEl.textContent = 'ℹ️ Service distant indisponible — moteur SQL local actif.';
    }
  }

  updateModePill();
  if ($('bEngine') && currentQ) {
    $('bEngine').textContent = getDefaultEngineLabel();
  }
  if ($('cEnginePill') && currentCodeQ) {
    $('cEnginePill').textContent = getDefaultEngineLabel();
  }
}

function bindWampTabTriggers() {
  const triggerWamp = (e) => {
    e.preventDefault();
    setActiveTab('wamp');
  };

  $('miniWampBtn')?.addEventListener('click', triggerWamp);
  $('tabWampBtn')?.addEventListener('click', triggerWamp);

  document.querySelectorAll('[data-tab="wamp"], [data-view="wamp"]').forEach((el) => {
    el.addEventListener('click', triggerWamp);
  });

  document.querySelectorAll('.left-sidebar button, .left-sidebar a, aside button, aside a').forEach((el) => {
    if (/serveur\s+wamp/i.test(el.textContent || '')) {
      el.addEventListener('click', triggerWamp);
    }
  });
}

function bindEvents() {
  $('sbToggleBtn')?.addEventListener('click', () => {
    state.sidebarCollapsed = !state.sidebarCollapsed;
    applySidebarState();
    saveState();
  });

  $('tabSqlBtn')?.addEventListener('click', () => setActiveTab('sql'));
  $('tabDdlBtn')?.addEventListener('click', () => setActiveTab('ddl'));
  $('tabModelBtn')?.addEventListener('click', () => setActiveTab('model'));
  $('tabCourseBtn')?.addEventListener('click', () => setActiveTab('course'));

  $('miniCourseBtn')?.addEventListener('click', () => setActiveTab('course'));
  $('miniSqlBtn')?.addEventListener('click', () => setActiveTab('sql'));
  $('miniCodeBtn')?.addEventListener('click', () => setActiveTab('code'));
  $('miniDdlBtn')?.addEventListener('click', () => setActiveTab('ddl'));
  $('miniModelBtn')?.addEventListener('click', () => setActiveTab('model'));
  bindWampTabTriggers();

  document.querySelectorAll('#allDomainsNav .domain-btn[data-cdom]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeCodeDomain = btn.dataset.cdom;
      if ($('codeDomQuickSel')) $('codeDomQuickSel').value = state.activeCodeDomain;
      saveState();
      setActiveTab('code');
      if (normalizeGenMode(state.genMode) === 'local') pickCodeQuestion('Local');
      else generateCodeQuestionWithAI();
    });
  });

  $('regenBtn')?.addEventListener('click', generateSqlQuestionWithAI);
  $('hintBtn')?.addEventListener('click', () => $('hintBox')?.classList.toggle('hidden'));
  $('clearBtn')?.addEventListener('click', () => {
    if ($('editor')) $('editor').value = '';
  });
  $('valBtn')?.addEventListener('click', handleValidateSql);
  $('solBtn')?.addEventListener('click', handleShowSqlSolution);

  $('editor')?.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleValidateSql();
    }
  });

  $('schemaBtn')?.addEventListener('click', () => {
    state.schemaCollapsed = !state.schemaCollapsed;
    $('schemaBtn').textContent = state.schemaCollapsed ? 'Déplier' : 'Replier';
    renderSchema();
  });

  $('restoreDbBtn')?.addEventListener('click', () => {
    dbRows = getDbRowsForKit(state.schemaKit || 'complet');
    customDbActive = false;
    renderSchema();
    hideAlert();
  });

  $('diffSel')?.addEventListener('change', (e) => {
    state.diff = e.target.value;
    saveState();
    pickSqlQuestion('Local');
  });

  $('conceptSel')?.addEventListener('change', (e) => {
    state.concept = e.target.value;
    saveState();
    pickSqlQuestion('Local');
  });

  $('ddlCatSel')?.addEventListener('change', (e) => {
    state.ddlCat = e.target.value;
    saveState();
    pickDdlQuestion();
  });
  $('regenDdlBtn')?.addEventListener('click', pickDdlQuestion);
  $('ddlHintBtn')?.addEventListener('click', () => $('ddlHintBox')?.classList.toggle('hidden'));
  $('clearDdlBtn')?.addEventListener('click', () => {
    if ($('ddlEditor')) $('ddlEditor').value = '';
  });
  $('valDdlBtn')?.addEventListener('click', handleValidateDdl);
  $('solDdlBtn')?.addEventListener('click', () => {
    if (!currentDdl || !$('ddlFbBox')) return;
    $('ddlFbBox').className = 'fb info';
    $('ddlFbBox').classList.remove('hidden');
    $('ddlFbBox').innerHTML = `<strong>💡 Solution</strong><pre class="sol-pre">${highlightSqlTokens(currentDdl.solution || '')}</pre>`;
  });
  $('ddlEditor')?.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleValidateDdl();
    }
  });

  $('scenarioSel')?.addEventListener('change', (e) => {
    state.scenarioId = e.target.value;
    state.modelStep = 1;
    state.mStep1Answers = {};
    saveState();
    renderModelView();
  });
  $('nextScenarioBtn')?.addEventListener('click', () => {
    const idx = MODEL_SCENARIOS.findIndex((s) => s.id === state.scenarioId);
    const next = MODEL_SCENARIOS[(idx + 1) % MODEL_SCENARIOS.length];
    state.scenarioId = next.id;
    state.modelStep = 1;
    state.mStep1Answers = {};
    saveState();
    renderModelView();
  });

  const syncCourseLevel = (lvl) => {
    state.courseLevel = lvl;
    saveState();
    renderCourseView();
  };
  const syncCourseDomain = (dom) => {
    state.courseDomain = dom;
    saveState();
    renderCourseView();
  };
  $('courseLvlSel')?.addEventListener('change', (e) => syncCourseLevel(e.target.value));
  $('courseDomainSel')?.addEventListener('change', (e) => syncCourseDomain(e.target.value));
  $('courseTopDomSel')?.addEventListener('change', (e) => syncCourseDomain(e.target.value));
  document.querySelectorAll('.lvl-btn[data-clvl]').forEach((btn) => {
    btn.addEventListener('click', () => syncCourseLevel(btn.dataset.clvl));
  });

  $('codeDiffSel')?.addEventListener('change', (e) => {
    state.codeDiff = e.target.value;
    saveState();
    pickCodeQuestion('Local');
  });
  $('codeDomQuickSel')?.addEventListener('change', (e) => {
    state.activeCodeDomain = e.target.value;
    saveState();
    pickCodeQuestion('Local');
  });
  $('openDomainCourseBtn')?.addEventListener('click', () => {
    state.courseDomain = state.activeCodeDomain;
    saveState();
    setActiveTab('course');
  });
  $('regenCodeBtn')?.addEventListener('click', generateCodeQuestionWithAI);
  $('codeHintBtn')?.addEventListener('click', () => $('codeHintBox')?.classList.toggle('hidden'));
  $('clearCodeBtn')?.addEventListener('click', () => {
    if ($('codeEditor')) $('codeEditor').value = '';
  });
  $('valCodeBtn')?.addEventListener('click', handleValidateCode);
  $('solCodeBtn')?.addEventListener('click', handleShowCodeSolution);
  $('codeEditor')?.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleValidateCode();
    }
  });

  $('wampRestartBtn')?.addEventListener('click', () => {
    state.wamp.running = true;
    saveState();
    renderWampView();
    showAlert('Services Apache 2.4, MariaDB 10.11 et PHP 8.3 redémarrés.');
  });
  $('wampSyncSqlBtn')?.addEventListener('click', () => {
    const db = getActiveWampDb();
    if (db && db.tables) {
      dbRows = Object.fromEntries(
        Object.entries(db.tables).map(([k, v]) => [k.toLowerCase(), (v.rows || []).map((r) => ({ ...r }))])
      );
      customDbActive = true;
      setActiveTab('sql');
      renderSchema();
      pickSqlQuestion('Local');
      showAlert(`Base "${state.wamp.activeDb}" chargée dans l'éditeur SQL.`);
    }
  });
  $('wampDumpBtn')?.addEventListener('click', exportSqlDump);
  $('sbExportSqlBtn')?.addEventListener('click', exportSqlDump);

  $('createDbBtn')?.addEventListener('click', () => {
    const raw = ($('newDbInput')?.value || '').trim().replace(/[^a-zA-Z0-9_]/g, '_');
    if (!raw) return;
    if (!state.wamp.databases[raw]) {
      state.wamp.databases[raw] = { tables: {} };
    }
    state.wamp.activeDb = raw;
    state.wamp.activeTable = '';
    $('newDbInput').value = '';
    saveState();
    renderWampView();
  });

  $('dropDbBtn')?.addEventListener('click', () => {
    const names = Object.keys(state.wamp.databases);
    if (names.length <= 1) {
      showAlert('Impossible de supprimer la dernière base de données.');
      return;
    }
    delete state.wamp.databases[state.wamp.activeDb];
    state.wamp.activeDb = Object.keys(state.wamp.databases)[0];
    state.wamp.activeTable = '';
    saveState();
    renderWampView();
  });

  document.querySelectorAll('.pma-tab').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      state.wamp.activeTab = tabBtn.dataset.pmatab;
      saveState();
      renderWampView();
    });
  });

  $('settingsBtn')?.addEventListener('click', () => {
    applyUiSettings();
    $('settingsModal')?.classList.remove('hidden');
  });
  $('closeSettingsBtn')?.addEventListener('click', () => $('settingsModal')?.classList.add('hidden'));
  $('doneSettingsBtn')?.addEventListener('click', () => $('settingsModal')?.classList.add('hidden'));

  $('themeSel')?.addEventListener('change', (e) => {
    state.ui.theme = e.target.value;
    state.ui.fontPattern = 'auto';
    state.ui.fontColor = '';
    state.ui.fontHue = null;
    applyUiSettings();
    saveState();
  });

  $('scaleRange')?.addEventListener('input', (e) => {
    state.ui.scale = Number(e.target.value);
    applyUiSettings();
    saveState();
  });

  $('fontRange')?.addEventListener('input', (e) => {
    state.ui.fontSize = Number(e.target.value);
    applyUiSettings();
    saveState();
  });

  $('examChk')?.addEventListener('change', (e) => {
    state.ui.examMode = Boolean(e.target.checked);
    applyUiSettings();
    saveState();
  });

  $('resetUiBtn')?.addEventListener('click', () => {
    state.ui = { ...defaultState().ui };
    applyUiSettings();
    saveState();
  });

  $('apiBtn')?.addEventListener('click', () => {
    $('apiModal')?.classList.remove('hidden');
    checkAiConnection();
  });
  $('closeModalBtn')?.addEventListener('click', () => $('apiModal')?.classList.add('hidden'));
  $('cancelKeyBtn')?.addEventListener('click', () => $('apiModal')?.classList.add('hidden'));
  $('checkAIButton')?.addEventListener('click', checkAiConnection);

  $('resetBtn')?.addEventListener('click', () => {
    const activeKit = SCHEMA_KITS[state.schemaKit] ? state.schemaKit : 'complet';
    state = { ...defaultState(), schemaKit: activeKit };
    dbRows = getDbRowsForKit(state.schemaKit);
    customDbActive = false;
    saveState();
    ensureSchemaKitControls();
    ensureGenModeSelectors();
    applyUiSettings();
    applySidebarState();
    updateHeaderStats();
    populateScenarioSelect();
    pickSqlQuestion('Local');
    renderSchema();
    setActiveTab('sql');
    showAlert('Progression réinitialisée.');
  });

  $('closeAlertBtn')?.addEventListener('click', hideAlert);
}

function init() {
  currentUser = loadSession();
  if (currentUser && currentUser.username) {
    const acc = loadAccounts()[getUserKey(currentUser.username)];
    if (acc && acc.progress) applyProgressSnapshot(acc.progress);
  }

  ensureAccountUi();
  initFeedbackModal();
  ensureSchemaKitControls();
  ensureGenModeSelectors();
  applyUiSettings();
  applySidebarState();
  updateHeaderStats();
  populateScenarioSelect();

  if ($('diffSel')) $('diffSel').value = state.diff;
  if ($('conceptSel')) $('conceptSel').value = state.concept;
  if ($('ddlCatSel')) $('ddlCatSel').value = state.ddlCat;
  if ($('codeDiffSel')) $('codeDiffSel').value = state.codeDiff;
  if ($('codeDomQuickSel')) $('codeDomQuickSel').value = state.activeCodeDomain;

  renderKeywordBar('kwBar', SQL_KEYWORDS, 'editor');
  renderKeywordBar('ddlKwBar', DDL_KEYWORDS, 'ddlEditor');

  pickSqlQuestion('Local');
  renderSchema();
  setActiveTab(state.activeTab || 'sql');
  bindEvents();
  checkAiConnection();
}

init();import {
  cloneDefaultDbRows,
  evalSelect,
  evalDML,
  sameSelectResult,
  sameDmlResult
} from './sql-engine.js';

const AI_API_BASE = 'https://iqlab.arpus.workers.dev';
const STORAGE_KEY = 'iqlab_v1_state';
const ACCOUNTS_KEY = 'iqlab_v1_accounts';
const SESSION_KEY = 'iqlab_v1_session';
const FEEDBACK_COOLDOWN_KEY = 'iqlab_v1_feedback_last_sent';
const FEEDBACK_COOLDOWN_MS = 30000;
const MAX_SQL_LEN = 600;
const MAX_CODE_LEN = 1400;

const SQL_KEYWORDS = [
  'SELECT', 'DISTINCT', '*', 'FROM', 'WHERE', 'AND', 'OR', 'BETWEEN',
  'IN', 'LIKE', 'IS NOT NULL', 'IS NULL', 'ORDER BY', 'ASC', 'DESC', 'LIMIT',
  'COUNT', 'AVG', 'SUM', 'MIN', 'MAX', 'GROUP BY', 'HAVING', 'JOIN', 'ON',
  'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM'
];

const DDL_KEYWORDS = [
  'CREATE TABLE', 'INT', 'VARCHAR(100)', 'DECIMAL(10,2)', 'DATE',
  'PRIMARY KEY', 'FOREIGN KEY', 'REFERENCES', 'NOT NULL', 'UNIQUE',
  'ALTER TABLE', 'ADD COLUMN', 'MODIFY COLUMN', 'DROP COLUMN',
  'INSERT INTO', 'UPDATE', 'SET', 'DELETE FROM', 'WHERE'
];

const CODE_KEYWORDS_BY_DOMAIN = {
  CPP: ['class', 'public:', 'private:', 'protected:', 'virtual', 'override', 'const', 'std::cout', 'std::vector', 'return 0;'],
  MICROPYTHON: ['from machine import Pin, PWM, ADC', 'import time', 'Pin(2, Pin.OUT)', '.value(1)', '.duty_u16()', 'while True:', 'time.sleep_ms(200)'],
  PYTHON: ['def ', 'return ', 'for ', 'in ', 'if ', 'elif ', 'else:', 'len(', 'sum(', '[x for x in '],
  WEB: ['document.querySelector(', 'addEventListener(', 'classList.toggle(', 'fetch(', 'async ', 'await ', 'display: flex;', 'grid-template-columns:'],
  PHPAJAX: ['<?php', 'header("Content-Type: application/json");', 'json_encode(', '$_GET', '$_POST', 'fetch("api.php")', 'PDO', 'prepare('],
  FLASK: ['@app.route("/api/', 'methods=["GET", "POST"]', 'request.get_json()', 'jsonify(', 'render_template(', '{{ item }}', '{% for x in items %}']
};

/* ---------- 12 NOUVELLES TABLES + KITS DE SCHÉMAS DE BASE ---------- */
const EXTENDED_BASE_TABLES = {
  departement: [
    { id_dept: 1, nom_dept: 'Informatique', budget: 140000, responsable: 'Gauthier' },
    { id_dept: 2, nom_dept: 'Commerce', budget: 95000, responsable: 'Dupont' },
    { id_dept: 3, nom_dept: 'Ressources Humaines', budget: 65000, responsable: 'Perez' },
    { id_dept: 4, nom_dept: 'Logistique', budget: 82000, responsable: 'Coquet' }
  ],
  projet: [
    { id_projet: 10, titre: 'Refonte ERP', budget_proj: 55000, statut: 'En cours', id_dept: 1 },
    { id_projet: 11, titre: 'Portail Client', budget_proj: 32000, statut: 'Terminé', id_dept: 1 },
    { id_projet: 12, titre: 'Prospection Nord', budget_proj: 18000, statut: 'En cours', id_dept: 2 },
    { id_projet: 13, titre: 'Onboarding RH', budget_proj: 14000, statut: 'Planifié', id_dept: 3 }
  ],
  affectation: [
    { id_aff: 1, Id_employe: 1, id_projet: 10, heures: 120 },
    { id_aff: 2, Id_employe: 2, id_projet: 12, heures: 85 },
    { id_aff: 3, Id_employe: 3, id_projet: 11, heures: 95 },
    { id_aff: 4, Id_employe: 4, id_projet: 10, heures: 140 },
    { id_aff: 5, Id_employe: 1, id_projet: 11, heures: 60 }
  ],
  produit: [
    { id_prod: 1, nom_prod: 'Clavier Mécanique', categorie: 'Hardware', prix: 89.9, stock: 24 },
    { id_prod: 2, nom_prod: 'Écran 27 Pouces', categorie: 'Hardware', prix: 249.0, stock: 11 },
    { id_prod: 3, nom_prod: 'Souris Ergonomique', categorie: 'Accessoires', prix: 45.5, stock: 40 },
    { id_prod: 4, nom_prod: 'Casque Audio USB-C', categorie: 'Audio', prix: 74.0, stock: 15 },
    { id_prod: 5, nom_prod: 'Hub USB-C 7 ports', categorie: 'Accessoires', prix: 39.9, stock: 0 }
  ],
  commande: [
    { id_cmd: 101, client: 'Pierre', date_cmd: '2026-10-02', statut_cmd: 'Livré', total_cmd: 135.4 },
    { id_cmd: 102, client: 'Marie', date_cmd: '2026-10-05', statut_cmd: 'Livré', total_cmd: 249.0 },
    { id_cmd: 103, client: 'Simon', date_cmd: '2026-10-08', statut_cmd: 'En cours', total_cmd: 113.9 },
    { id_cmd: 104, client: 'Pierre', date_cmd: '2026-10-12', statut_cmd: 'Livré', total_cmd: 74.0 }
  ],
  ligne_commande: [
    { id_ligne: 1, id_cmd: 101, id_prod: 1, quantite: 1, prix_unit: 89.9 },
    { id_ligne: 2, id_cmd: 101, id_prod: 3, quantite: 1, prix_unit: 45.5 },
    { id_ligne: 3, id_cmd: 102, id_prod: 2, quantite: 1, prix_unit: 249.0 },
    { id_ligne: 4, id_cmd: 103, id_prod: 4, quantite: 1, prix_unit: 74.0 },
    { id_ligne: 5, id_cmd: 103, id_prod: 5, quantite: 1, prix_unit: 39.9 },
    { id_ligne: 6, id_cmd: 104, id_prod: 4, quantite: 1, prix_unit: 74.0 }
  ],
  auteur: [
    { id_auteur: 1, nom_auteur: 'Hugo', prenom_auteur: 'Victor', pays_auteur: 'France' },
    { id_auteur: 2, nom_auteur: 'Orwell', prenom_auteur: 'George', pays_auteur: 'Royaume-Uni' },
    { id_auteur: 3, nom_auteur: 'Le Guin', prenom_auteur: 'Ursula', pays_auteur: 'États-Unis' }
  ],
  livre: [
    { id_livre: 201, titre: 'Les Misérables', annee: 1862, genre: 'Roman', id_auteur: 1 },
    { id_livre: 202, titre: '1984', annee: 1949, genre: 'Science-Fiction', id_auteur: 2 },
    { id_livre: 203, titre: 'La Main gauche de la nuit', annee: 1969, genre: 'Science-Fiction', id_auteur: 3 },
    { id_livre: 204, titre: 'Notre-Dame de Paris', annee: 1831, genre: 'Roman', id_auteur: 1 }
  ],
  emprunt: [
    { id_emp: 1, id_livre: 202, lecteur: 'Nelly', date_emprunt: '2026-11-01', rendu: 1 },
    { id_emp: 2, id_livre: 201, lecteur: 'Eric', date_emprunt: '2026-11-04', rendu: 0 },
    { id_emp: 3, id_livre: 203, lecteur: 'Alex', date_emprunt: '2026-11-07', rendu: 0 },
    { id_emp: 4, id_livre: 202, lecteur: 'Nelly', date_emprunt: '2026-11-10', rendu: 1 }
  ],
  etudiant: [
    { id_etud: 1, nom_etud: 'Martin', prenom_etud: 'Léa', promo: 'BTS SIO 2', moyenne: 15.4 },
    { id_etud: 2, nom_etud: 'Bernard', prenom_etud: 'Lucas', promo: 'BTS SIO 2', moyenne: 12.8 },
    { id_etud: 3, nom_etud: 'Thomas', prenom_etud: 'Chloé', promo: 'BTS SIO 1', moyenne: 16.7 },
    { id_etud: 4, nom_etud: 'Robert', prenom_etud: 'Noah', promo: 'BTS SIO 1', moyenne: 11.2 }
  ],
  cours: [
    { id_cours: 301, intitule: 'Bases de Données SQL', credits: 4, volume_h: 48 },
    { id_cours: 302, intitule: 'Programmation Orientée Objet', credits: 5, volume_h: 60 },
    { id_cours: 303, intitule: 'Réseaux & Systèmes', credits: 4, volume_h: 42 }
  ],
  inscription: [
    { id_insc: 1, id_etud: 1, id_cours: 301, note: 17.0 },
    { id_insc: 2, id_etud: 1, id_cours: 302, note: 14.5 },
    { id_insc: 3, id_etud: 2, id_cours: 301, note: 13.0 },
    { id_insc: 4, id_etud: 3, id_cours: 301, note: 18.0 },
    { id_insc: 5, id_etud: 4, id_cours: 303, note: 11.5 }
  ]
};

const SCHEMA_KITS = {
  complet: {
    label: 'Kit Complet (16 tables)',
    desc: 'Toutes les tables : RH, Projets, E-commerce, Bibliothèque et Scolarité.',
    tables: null
  },
  entreprise_rh: {
    label: 'Kit Entreprise & RH (5 tables)',
    desc: 'employer, agence, departement, projet, affectation.',
    tables: ['employer', 'agence', 'departement', 'projet', 'affectation']
  },
  ecommerce: {
    label: 'Kit E-commerce (5 tables)',
    desc: 'utilisateur, achat, produit, commande, ligne_commande.',
    tables: ['utilisateur', 'achat', 'produit', 'commande', 'ligne_commande']
  },
  bibliotheque: {
    label: 'Kit Bibliothèque (3 tables)',
    desc: 'auteur, livre, emprunt.',
    tables: ['auteur', 'livre', 'emprunt']
  },
  scolarite: {
    label: 'Kit Scolarité (3 tables)',
    desc: 'etudiant, cours, inscription.',
    tables: ['etudiant', 'cours', 'inscription']
  }
};

function buildFullDbRows() {
  const base = cloneDefaultDbRows();
  const merged = { ...base };
  Object.entries(EXTENDED_BASE_TABLES).forEach(([tName, rows]) => {
    merged[tName] = rows.map((r) => ({ ...r }));
  });
  return merged;
}

function getDbRowsForKit(kitKey = 'complet') {
  const full = buildFullDbRows();
  const kit = SCHEMA_KITS[kitKey] || SCHEMA_KITS.complet;
  if (!Array.isArray(kit.tables) || kit.tables.length === 0) {
    return full;
  }
  const subset = {};
  kit.tables.forEach((tName) => {
    if (full[tName]) subset[tName] = full[tName].map((r) => ({ ...r }));
  });
  return Object.keys(subset).length ? subset : full;
}

const SQL_TEMPLATES = [
  {
    id: 'sql-1',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez le Nom, le Prenom et la Ville de tous les employés de la table employer.',
    hint: 'Utilisez SELECT Nom, Prenom, Ville FROM employer;',
    solution: 'SELECT Nom, Prenom, Ville FROM employer;',
    explanation: 'SELECT permet de choisir les colonnes à projeter depuis une table.',
    xp: 20
  },
  {
    id: 'sql-2',
    concept: 'WHERE',
    diff: 'Débutant',
    prompt: 'Listez toutes les informations des employés habitant à Nice.',
    hint: "Filtrez avec WHERE Ville = 'Nice'.",
    solution: "SELECT * FROM employer WHERE Ville = 'Nice';",
    explanation: 'La clause WHERE filtre les lignes selon une condition booléenne.',
    xp: 20
  },
  {
    id: 'sql-3',
    concept: 'NULL',
    diff: 'Débutant',
    prompt: 'Affichez le Nom et le Prenom des employés dont Code_postal est renseigné (non NULL).',
    hint: 'En SQL, utilisez IS NOT NULL (jamais = NULL).',
    solution: 'SELECT Nom, Prenom FROM employer WHERE Code_postal IS NOT NULL;',
    explanation: 'IS NOT NULL teste la présence d’une valeur non nulle.',
    xp: 25
  },
  {
    id: 'sql-4',
    concept: 'ORDER BY',
    diff: 'Intermédiaire',
    prompt: 'Affichez le Nom et le Salaire des employés triés par Salaire décroissant.',
    hint: 'Ajoutez ORDER BY Salaire DESC.',
    solution: 'SELECT Nom, Salaire FROM employer ORDER BY Salaire DESC;',
    explanation: 'ORDER BY ... DESC trie du plus grand au plus petit.',
    xp: 25
  },
  {
    id: 'sql-5',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Calculez le montant total des achats (SUM(tarif)) par client dans la table achat.',
    hint: 'Utilisez SUM(tarif) avec GROUP BY client.',
    solution: 'SELECT client, SUM(tarif) FROM achat GROUP BY client;',
    explanation: 'GROUP BY regroupe les lignes par client avant d’appliquer SUM().',
    xp: 30
  },
  {
    id: 'sql-6',
    concept: 'JOIN',
    diff: 'Avancé',
    prompt: 'Affichez le Nom de l’employé et la Localite de son agence (jointure sur Ref).',
    hint: 'Joignez employer et agence sur employer.Ref = agence.Ref.',
    solution: 'SELECT employer.Nom, agence.Localite FROM employer JOIN agence ON employer.Ref = agence.Ref;',
    explanation: 'JOIN ... ON relie deux tables via leurs colonnes communes.',
    xp: 35
  },
  {
    id: 'sql-7',
    concept: 'JOIN',
    diff: 'Expert',
    prompt: 'Affichez le Nom et le Salaire des employés rattachés à une agence située à Lille, triés par Salaire décroissant.',
    hint: "Joignez employer et agence sur Ref, filtrez agence.Localite = 'Lille' puis ajoutez ORDER BY employer.Salaire DESC.",
    solution: "SELECT employer.Nom, employer.Salaire FROM employer JOIN agence ON employer.Ref = agence.Ref WHERE agence.Localite = 'Lille' ORDER BY employer.Salaire DESC;",
    explanation: 'Combine une jointure sur Ref, un filtre WHERE sur la table agence et un tri ORDER BY DESC.',
    xp: 45
  },
  {
    id: 'sql-8',
    concept: 'GROUP BY',
    diff: 'Expert',
    prompt: 'Calculez le montant total des achats (SUM(tarif)) par client pour les achats à partir de 20, trié par montant décroissant.',
    hint: 'Filtrez tarif >= 20 avec WHERE, regroupez par client avec GROUP BY et triez avec ORDER BY SUM(tarif) DESC.',
    solution: 'SELECT client, SUM(tarif) FROM achat WHERE tarif >= 20 GROUP BY client ORDER BY SUM(tarif) DESC;',
    explanation: 'Enchaîne WHERE (filtrage des lignes), GROUP BY + SUM (agrégation) et ORDER BY (tri).',
    xp: 45
  },
  {
    id: 'sql-9',
    concept: 'WHERE',
    diff: 'Débutant',
    prompt: 'Affichez le nom_prod et le prix des produits de la catégorie Hardware dans la table produit.',
    hint: "Filtrez avec WHERE categorie = 'Hardware'.",
    solution: "SELECT nom_prod, prix FROM produit WHERE categorie = 'Hardware';",
    explanation: 'Sélectionne des colonnes ciblées sur la table produit selon la catégorie.',
    xp: 20
  },
  {
    id: 'sql-10',
    concept: 'WHERE',
    diff: 'Débutant',
    prompt: 'Listez les produits en rupture de stock (stock = 0) depuis la table produit.',
    hint: 'Utilisez WHERE stock = 0.',
    solution: 'SELECT * FROM produit WHERE stock = 0;',
    explanation: 'Permet de repérer rapidement les articles indisponibles en stock.',
    xp: 20
  },
  {
    id: 'sql-11',
    concept: 'ORDER BY',
    diff: 'Intermédiaire',
    prompt: 'Affichez nom_prod et prix des produits triés par prix croissant.',
    hint: 'Utilisez ORDER BY prix ASC.',
    solution: 'SELECT nom_prod, prix FROM produit ORDER BY prix ASC;',
    explanation: 'ORDER BY ... ASC trie du plus petit au plus grand.',
    xp: 25
  },
  {
    id: 'sql-12',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Calculez le montant total des commandes (SUM(total_cmd)) par client dans la table commande.',
    hint: 'Utilisez SUM(total_cmd) et GROUP BY client.',
    solution: 'SELECT client, SUM(total_cmd) FROM commande GROUP BY client;',
    explanation: 'Agrège le montant des commandes par client.',
    xp: 30
  },
  {
    id: 'sql-13',
    concept: 'JOIN',
    diff: 'Avancé',
    prompt: 'Affichez le titre de chaque livre et le nom_auteur de son auteur (jointure sur id_auteur).',
    hint: 'Joignez livre et auteur sur livre.id_auteur = auteur.id_auteur.',
    solution: 'SELECT livre.titre, auteur.nom_auteur FROM livre JOIN auteur ON livre.id_auteur = auteur.id_auteur;',
    explanation: 'Relie chaque livre à son auteur via la clé étrangère id_auteur.',
    xp: 35
  },
  {
    id: 'sql-14',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Affichez les titres et années des livres de Science-Fiction publiés après 1950.',
    hint: "Combinez genre = 'Science-Fiction' AND annee > 1950.",
    solution: "SELECT titre, annee FROM livre WHERE genre = 'Science-Fiction' AND annee > 1950;",
    explanation: 'AND impose que les deux conditions soient vraies simultanément.',
    xp: 30
  },
  {
    id: 'sql-15',
    concept: 'JOIN',
    diff: 'Avancé',
    prompt: 'Affichez le lecteur, la date_emprunt et le titre du livre emprunté (jointure emprunt et livre sur id_livre).',
    hint: 'Joignez emprunt et livre sur emprunt.id_livre = livre.id_livre.',
    solution: 'SELECT emprunt.lecteur, emprunt.date_emprunt, livre.titre FROM emprunt JOIN livre ON emprunt.id_livre = livre.id_livre;',
    explanation: 'Croise les emprunts avec les informations descriptives de chaque livre.',
    xp: 35
  },
  {
    id: 'sql-16',
    concept: 'ORDER BY',
    diff: 'Intermédiaire',
    prompt: 'Affichez nom_etud, prenom_etud et moyenne des étudiants triés par moyenne décroissante.',
    hint: 'Utilisez ORDER BY moyenne DESC.',
    solution: 'SELECT nom_etud, prenom_etud, moyenne FROM etudiant ORDER BY moyenne DESC;',
    explanation: 'Classe les étudiants de la meilleure moyenne à la plus basse.',
    xp: 25
  },
  {
    id: 'sql-17',
    concept: 'JOIN',
    diff: 'Avancé',
    prompt: 'Affichez le nom_etud, l’intitule du cours et la note obtenue (jointures inscription, etudiant et cours).',
    hint: 'Joignez inscription avec etudiant sur id_etud et avec cours sur id_cours.',
    solution: 'SELECT etudiant.nom_etud, cours.intitule, inscription.note FROM inscription JOIN etudiant ON inscription.id_etud = etudiant.id_etud JOIN cours ON inscription.id_cours = cours.id_cours;',
    explanation: 'Jointure triple reliant l’étudiant, le cours et la note d’inscription.',
    xp: 40
  },
  {
    id: 'sql-18',
    concept: 'GROUP BY',
    diff: 'Avancé',
    prompt: 'Calculez le total des heures (SUM(heures)) par projet dans la table affectation.',
    hint: 'Utilisez SUM(heures) avec GROUP BY id_projet.',
    solution: 'SELECT id_projet, SUM(heures) FROM affectation GROUP BY id_projet;',
    explanation: 'Permet d’agréger la charge horaire affectée à chaque projet.',
    xp: 35
  },
  {
    id: 'sql-19',
    concept: 'JOIN',
    diff: 'Expert',
    prompt: 'Affichez le titre du projet et le nom_dept du département associé (jointure sur id_dept).',
    hint: 'Joignez projet et departement sur projet.id_dept = departement.id_dept.',
    solution: 'SELECT projet.titre, departement.nom_dept FROM projet JOIN departement ON projet.id_dept = departement.id_dept;',
    explanation: 'Associe chaque projet au département qui le porte.',
    xp: 35
  },
  {
    id: 'sql-20',
    concept: 'JOIN',
    diff: 'Expert',
    prompt: 'Affichez le client, la date_cmd, le nom_prod et la quantite pour chaque ligne de commande.',
    hint: 'Joignez ligne_commande avec commande sur id_cmd et avec produit sur id_prod.',
    solution: 'SELECT commande.client, commande.date_cmd, produit.nom_prod, ligne_commande.quantite FROM ligne_commande JOIN commande ON ligne_commande.id_cmd = commande.id_cmd JOIN produit ON ligne_commande.id_prod = produit.id_prod;',
    explanation: 'Reconstitue le détail produit par produit de chaque commande client.',
    xp: 45
  }
];

const EXTRA_KIT_SQL_TEMPLATES = [
  {
    id: 'sql-21',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez le Nom, le Prenom et la Ville de tous les utilisateurs de la table utilisateur.',
    hint: 'Utilisez SELECT Nom, Prenom, Ville FROM utilisateur;',
    solution: 'SELECT Nom, Prenom, Ville FROM utilisateur;',
    explanation: 'Projette les colonnes principales de la table utilisateur.',
    xp: 20
  },
  {
    id: 'sql-22',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Listez les utilisateurs dont l’Age est supérieur ou égal à 30 dans la table utilisateur.',
    hint: 'Filtrez avec WHERE Age >= 30.',
    solution: 'SELECT * FROM utilisateur WHERE Age >= 30;',
    explanation: 'Filtre les enregistrements de la table utilisateur selon l’Age.',
    xp: 25
  },
  {
    id: 'sql-23',
    concept: 'ORDER BY',
    diff: 'Intermédiaire',
    prompt: 'Affichez le Nom et la Ville des utilisateurs triés par Nom croissant.',
    hint: 'Utilisez ORDER BY Nom ASC.',
    solution: 'SELECT Nom, Ville FROM utilisateur ORDER BY Nom ASC;',
    explanation: 'Trie les utilisateurs par ordre alphabétique sur Nom.',
    xp: 25
  },
  {
    id: 'sql-24',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez le nom_dept et le budget de tous les départements de la table departement.',
    hint: 'Utilisez SELECT nom_dept, budget FROM departement;',
    solution: 'SELECT nom_dept, budget FROM departement;',
    explanation: 'Sélectionne le nom et le budget de chaque département.',
    xp: 20
  },
  {
    id: 'sql-25',
    concept: 'WHERE',
    diff: 'Débutant',
    prompt: 'Affichez le nom_auteur et le pays_auteur des auteurs de la table auteur.',
    hint: 'Utilisez SELECT nom_auteur, pays_auteur FROM auteur;',
    solution: 'SELECT nom_auteur, pays_auteur FROM auteur;',
    explanation: 'Projette les colonnes utiles depuis la table auteur.',
    xp: 20
  },
  {
    id: 'sql-26',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Affichez l’id_cours et la note moyenne (AVG(note)) par cours dans la table inscription.',
    hint: 'Utilisez AVG(note) avec GROUP BY id_cours.',
    solution: 'SELECT id_cours, AVG(note) FROM inscription GROUP BY id_cours;',
    explanation: 'Calcule la moyenne des notes par cours.',
    xp: 30
  }
];

const MASSIVE_SQL_TEMPLATES = [
  {
    id: 'sql-27',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez le Nom, le Prenom et le Salaire de tous les employés de la table employer.',
    hint: 'Utilisez SELECT Nom, Prenom, Salaire FROM employer;',
    solution: 'SELECT Nom, Prenom, Salaire FROM employer;',
    explanation: 'Projette les informations salariales de base des employés.',
    xp: 20
  },
  {
    id: 'sql-28',
    concept: 'WHERE',
    diff: 'Débutant',
    prompt: 'Listez les employés dont le Salaire est supérieur à 3000 dans la table employer.',
    hint: 'Filtrez avec WHERE Salaire > 3000.',
    solution: 'SELECT * FROM employer WHERE Salaire > 3000;',
    explanation: 'Filtre les employés selon un seuil de salaire.',
    xp: 20
  },
  {
    id: 'sql-29',
    concept: 'WHERE',
    diff: 'Débutant',
    prompt: 'Affichez le Nom et la Ville des employés dont l’Age est inférieur ou égal à 35.',
    hint: 'Utilisez WHERE Age <= 35.',
    solution: 'SELECT Nom, Ville FROM employer WHERE Age <= 35;',
    explanation: 'Filtre les employés sur une borne supérieure d’âge.',
    xp: 20
  },
  {
    id: 'sql-30',
    concept: 'NULL',
    diff: 'Débutant',
    prompt: 'Listez les employés dont le Code_postal est NULL dans la table employer.',
    hint: 'Utilisez WHERE Code_postal IS NULL.',
    solution: 'SELECT * FROM employer WHERE Code_postal IS NULL;',
    explanation: 'Repère les enregistrements où Code_postal n’est pas renseigné.',
    xp: 20
  },
  {
    id: 'sql-31',
    concept: 'ORDER BY',
    diff: 'Débutant',
    prompt: 'Affichez le Nom et l’Age des employés triés par Age croissant.',
    hint: 'Utilisez ORDER BY Age ASC.',
    solution: 'SELECT Nom, Age FROM employer ORDER BY Age ASC;',
    explanation: 'Trie les employés du plus jeune au plus âgé.',
    xp: 20
  },
  {
    id: 'sql-32',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez la Localite et le Chiffre_affaires de toutes les agences dans la table agence.',
    hint: 'Utilisez SELECT Localite, Chiffre_affaires FROM agence;',
    solution: 'SELECT Localite, Chiffre_affaires FROM agence;',
    explanation: 'Sélectionne la localisation et le chiffre d’affaires de chaque agence.',
    xp: 20
  },
  {
    id: 'sql-33',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Affichez les agences dont le Chiffre_affaires est supérieur ou égal à 500000.',
    hint: 'Utilisez WHERE Chiffre_affaires >= 500000.',
    solution: 'SELECT * FROM agence WHERE Chiffre_affaires >= 500000;',
    explanation: 'Filtre les agences à fort chiffre d’affaires.',
    xp: 25
  },
  {
    id: 'sql-34',
    concept: 'ORDER BY',
    diff: 'Intermédiaire',
    prompt: 'Affichez la Localite et le Chiffre_affaires des agences triés par Chiffre_affaires décroissant.',
    hint: 'Utilisez ORDER BY Chiffre_affaires DESC.',
    solution: 'SELECT Localite, Chiffre_affaires FROM agence ORDER BY Chiffre_affaires DESC;',
    explanation: 'Classe les agences du chiffre d’affaires le plus élevé au plus faible.',
    xp: 25
  },
  {
    id: 'sql-35',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Affichez le Nom, le Prenom et la Ville des employés habitant à Paris ou Lyon.',
    hint: "Utilisez WHERE Ville IN ('Paris', 'Lyon').",
    solution: "SELECT Nom, Prenom, Ville FROM employer WHERE Ville IN ('Paris', 'Lyon');",
    explanation: 'IN permet de tester l’appartenance à une liste de valeurs.',
    xp: 25
  },
  {
    id: 'sql-36',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Affichez le Nom et le Salaire des employés dont le Salaire est compris entre 2500 et 4000.',
    hint: 'Utilisez WHERE Salaire BETWEEN 2500 AND 4000.',
    solution: 'SELECT Nom, Salaire FROM employer WHERE Salaire BETWEEN 2500 AND 4000;',
    explanation: 'BETWEEN filtre les valeurs incluses dans un intervalle.',
    xp: 25
  },
  {
    id: 'sql-37',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Calculez le salaire moyen (AVG(Salaire)) par Ville dans la table employer.',
    hint: 'Utilisez AVG(Salaire) avec GROUP BY Ville.',
    solution: 'SELECT Ville, AVG(Salaire) FROM employer GROUP BY Ville;',
    explanation: 'Calcule la moyenne des salaires regroupés par ville.',
    xp: 30
  },
  {
    id: 'sql-38',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Comptez le nombre d’employés (COUNT(*)) par Ville dans la table employer.',
    hint: 'Utilisez COUNT(*) avec GROUP BY Ville.',
    solution: 'SELECT Ville, COUNT(*) FROM employer GROUP BY Ville;',
    explanation: 'Dénombre les employés présents dans chaque ville.',
    xp: 30
  },
  {
    id: 'sql-39',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Affichez pour chaque agence (Ref) le cumul des salaires (SUM(Salaire)) des employés.',
    hint: 'Utilisez SUM(Salaire) avec GROUP BY Ref.',
    solution: 'SELECT Ref, SUM(Salaire) FROM employer GROUP BY Ref;',
    explanation: 'Agrège la masse salariale par référence d’agence.',
    xp: 30
  },
  {
    id: 'sql-40',
    concept: 'WHERE',
    diff: 'Débutant',
    prompt: 'Affichez le titre et le statut de tous les projets dans la table projet.',
    hint: 'Utilisez SELECT titre, statut FROM projet;',
    solution: 'SELECT titre, statut FROM projet;',
    explanation: 'Projette le titre et l’état d’avancement de chaque projet.',
    xp: 20
  },
  {
    id: 'sql-41',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: "Listez les projets dont le statut est 'En cours' dans la table projet.",
    hint: "Utilisez WHERE statut = 'En cours'.",
    solution: "SELECT * FROM projet WHERE statut = 'En cours';",
    explanation: 'Filtre uniquement les projets actuellement actifs.',
    xp: 25
  },
  {
    id: 'sql-42',
    concept: 'ORDER BY',
    diff: 'Intermédiaire',
    prompt: 'Affichez le titre et le budget_proj des projets triés par budget_proj décroissant.',
    hint: 'Utilisez ORDER BY budget_proj DESC.',
    solution: 'SELECT titre, budget_proj FROM projet ORDER BY budget_proj DESC;',
    explanation: 'Trie les projets du plus gros budget au plus petit.',
    xp: 25
  },
  {
    id: 'sql-43',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Calculez le budget total des projets (SUM(budget_proj)) par statut.',
    hint: 'Utilisez SUM(budget_proj) avec GROUP BY statut.',
    solution: 'SELECT statut, SUM(budget_proj) FROM projet GROUP BY statut;',
    explanation: 'Cumule les budgets de projets selon leur statut.',
    xp: 30
  },
  {
    id: 'sql-44',
    concept: 'JOIN',
    diff: 'Avancé',
    prompt: 'Affichez le Nom, le Prenom et la Localite de l’agence pour chaque employé.',
    hint: 'Joignez employer et agence sur Ref.',
    solution: 'SELECT employer.Nom, employer.Prenom, agence.Localite FROM employer JOIN agence ON employer.Ref = agence.Ref;',
    explanation: 'Associe chaque employé à la localité de son agence.',
    xp: 35
  },
  {
    id: 'sql-45',
    concept: 'JOIN',
    diff: 'Avancé',
    prompt: 'Affichez le titre du projet et le responsable du département associé.',
    hint: 'Joignez projet et departement sur id_dept.',
    solution: 'SELECT projet.titre, departement.responsable FROM projet JOIN departement ON projet.id_dept = departement.id_dept;',
    explanation: 'Relie chaque projet au responsable de son département.',
    xp: 35
  },
  {
    id: 'sql-46',
    concept: 'JOIN',
    diff: 'Avancé',
    prompt: 'Affichez le Nom de l’employé, le titre du projet et le nombre d’heures affectées.',
    hint: 'Joignez affectation avec employer (Id_employe = Id) et avec projet (id_projet).',
    solution: 'SELECT employer.Nom, projet.titre, affectation.heures FROM affectation JOIN employer ON affectation.Id_employe = employer.Id JOIN projet ON affectation.id_projet = projet.id_projet;',
    explanation: 'Croise les affectations avec l’employé et le projet concerné.',
    xp: 40
  },
  {
    id: 'sql-47',
    concept: 'GROUP BY',
    diff: 'Avancé',
    prompt: 'Calculez le total des heures (SUM(heures)) par employé (Id_employe) dans affectation.',
    hint: 'Utilisez SUM(heures) avec GROUP BY Id_employe.',
    solution: 'SELECT Id_employe, SUM(heures) FROM affectation GROUP BY Id_employe;',
    explanation: 'Additionne les heures travaillées par identifiant d’employé.',
    xp: 35
  },
  {
    id: 'sql-48',
    concept: 'GROUP BY',
    diff: 'Expert',
    prompt: 'Calculez le total des heures (SUM(heures)) par projet pour les affectations d’au moins 90 heures.',
    hint: 'Filtrez heures >= 90 avec WHERE, regroupez par id_projet et utilisez SUM(heures).',
    solution: 'SELECT id_projet, SUM(heures) FROM affectation WHERE heures >= 90 GROUP BY id_projet;',
    explanation: 'Combine filtre ligne, agrégation par projet et somme des heures.',
    xp: 45
  },
  {
    id: 'sql-49',
    concept: 'ORDER BY',
    diff: 'Expert',
    prompt: 'Affichez le nom_dept et le budget des départements triés par budget décroissant.',
    hint: 'Utilisez ORDER BY budget DESC.',
    solution: 'SELECT nom_dept, budget FROM departement ORDER BY budget DESC;',
    explanation: 'Classe les départements selon leur dotation budgétaire.',
    xp: 25
  },
  {
    id: 'sql-50',
    concept: 'WHERE',
    diff: 'Expert',
    prompt: 'Affichez les projets dont le budget_proj est supérieur à 20000 et dont le statut est En cours.',
    hint: "Combinez budget_proj > 20000 AND statut = 'En cours'.",
    solution: "SELECT * FROM projet WHERE budget_proj > 20000 AND statut = 'En cours';",
    explanation: 'Filtre simultanément sur le budget et le statut d’exécution.',
    xp: 35
  },
  {
    id: 'sql-51',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez toutes les lignes de la table achat.',
    hint: 'Utilisez SELECT * FROM achat;',
    solution: 'SELECT * FROM achat;',
    explanation: 'Récupère l’ensemble des colonnes et lignes de la table achat.',
    xp: 20
  },
  {
    id: 'sql-52',
    concept: 'WHERE',
    diff: 'Débutant',
    prompt: "Affichez les achats réalisés par le client 'Pierre' dans la table achat.",
    hint: "Filtrez avec WHERE client = 'Pierre'.",
    solution: "SELECT * FROM achat WHERE client = 'Pierre';",
    explanation: 'Sélectionne l’historique d’achats d’un client donné.',
    xp: 20
  },
  {
    id: 'sql-53',
    concept: 'WHERE',
    diff: 'Débutant',
    prompt: 'Affichez les achats dont le tarif est supérieur à 50 dans la table achat.',
    hint: 'Utilisez WHERE tarif > 50.',
    solution: 'SELECT * FROM achat WHERE tarif > 50;',
    explanation: 'Filtre les transactions dépassant 50.',
    xp: 20
  },
  {
    id: 'sql-54',
    concept: 'ORDER BY',
    diff: 'Débutant',
    prompt: 'Affichez le client, le tarif et la date des achats triés par tarif décroissant.',
    hint: 'Utilisez ORDER BY tarif DESC.',
    solution: 'SELECT client, tarif, date FROM achat ORDER BY tarif DESC;',
    explanation: 'Trie les achats du montant le plus élevé au plus bas.',
    xp: 20
  },
  {
    id: 'sql-55',
    concept: 'ORDER BY',
    diff: 'Intermédiaire',
    prompt: 'Affichez les achats triés par date croissante.',
    hint: 'Utilisez ORDER BY date ASC.',
    solution: 'SELECT * FROM achat ORDER BY date ASC;',
    explanation: 'Ordonne chronologiquement les achats du plus ancien au plus récent.',
    xp: 25
  },
  {
    id: 'sql-56',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Comptez le nombre d’achats (COUNT(*)) par client dans la table achat.',
    hint: 'Utilisez COUNT(*) avec GROUP BY client.',
    solution: 'SELECT client, COUNT(*) FROM achat GROUP BY client;',
    explanation: 'Compte la fréquence d’achat par client.',
    xp: 30
  },
  {
    id: 'sql-57',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Calculez le tarif moyen (AVG(tarif)) par client dans la table achat.',
    hint: 'Utilisez AVG(tarif) avec GROUP BY client.',
    solution: 'SELECT client, AVG(tarif) FROM achat GROUP BY client;',
    explanation: 'Calcule le panier moyen par client sur la table achat.',
    xp: 30
  },
  {
    id: 'sql-58',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez le nom_prod, la categorie et le stock de tous les produits.',
    hint: 'Utilisez SELECT nom_prod, categorie, stock FROM produit;',
    solution: 'SELECT nom_prod, categorie, stock FROM produit;',
    explanation: 'Projette les attributs essentiels du catalogue produit.',
    xp: 20
  },
  {
    id: 'sql-59',
    concept: 'WHERE',
    diff: 'Débutant',
    prompt: 'Affichez les produits dont le prix est inférieur à 80 dans la table produit.',
    hint: 'Utilisez WHERE prix < 80.',
    solution: 'SELECT * FROM produit WHERE prix < 80;',
    explanation: 'Filtre les produits abordables sous le seuil de 80.',
    xp: 20
  },
  {
    id: 'sql-60',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: "Affichez le nom_prod et le stock des produits de catégorie 'Accessoires' avec stock > 0.",
    hint: "Combinez categorie = 'Accessoires' AND stock > 0.",
    solution: "SELECT nom_prod, stock FROM produit WHERE categorie = 'Accessoires' AND stock > 0;",
    explanation: 'Filtre les accessoires disponibles en stock.',
    xp: 25
  },
  {
    id: 'sql-61',
    concept: 'ORDER BY',
    diff: 'Intermédiaire',
    prompt: 'Affichez le nom_prod et le stock des produits triés par stock décroissant.',
    hint: 'Utilisez ORDER BY stock DESC.',
    solution: 'SELECT nom_prod, stock FROM produit ORDER BY stock DESC;',
    explanation: 'Classe les produits du stock le plus important au plus faible.',
    xp: 25
  },
  {
    id: 'sql-62',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Calculez le stock total (SUM(stock)) par categorie dans la table produit.',
    hint: 'Utilisez SUM(stock) avec GROUP BY categorie.',
    solution: 'SELECT categorie, SUM(stock) FROM produit GROUP BY categorie;',
    explanation: 'Additionne les unités en stock par catégorie de produit.',
    xp: 30
  },
  {
    id: 'sql-63',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Affichez le prix moyen (AVG(prix)) par categorie dans la table produit.',
    hint: 'Utilisez AVG(prix) avec GROUP BY categorie.',
    solution: 'SELECT categorie, AVG(prix) FROM produit GROUP BY categorie;',
    explanation: 'Calcule le prix moyen pratiqué dans chaque catégorie.',
    xp: 30
  },
  {
    id: 'sql-64',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez l’id_cmd, le client, le statut_cmd et le total_cmd de toutes les commandes.',
    hint: 'Utilisez SELECT id_cmd, client, statut_cmd, total_cmd FROM commande;',
    solution: 'SELECT id_cmd, client, statut_cmd, total_cmd FROM commande;',
    explanation: 'Projette les informations clés de chaque commande.',
    xp: 20
  },
  {
    id: 'sql-65',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: "Listez les commandes dont le statut_cmd est 'Livré' dans la table commande.",
    hint: "Utilisez WHERE statut_cmd = 'Livré'.",
    solution: "SELECT * FROM commande WHERE statut_cmd = 'Livré';",
    explanation: 'Filtre les commandes déjà livrées.',
    xp: 25
  },
  {
    id: 'sql-66',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Comptez le nombre de commandes (COUNT(*)) par client dans la table commande.',
    hint: 'Utilisez COUNT(*) avec GROUP BY client.',
    solution: 'SELECT client, COUNT(*) FROM commande GROUP BY client;',
    explanation: 'Compte combien de commandes a passé chaque client.',
    xp: 30
  },
  {
    id: 'sql-67',
    concept: 'JOIN',
    diff: 'Avancé',
    prompt: 'Affichez l’id_cmd, le client et le nom_prod pour chaque ligne de commande.',
    hint: 'Joignez ligne_commande avec commande (id_cmd) et produit (id_prod).',
    solution: 'SELECT ligne_commande.id_cmd, commande.client, produit.nom_prod FROM ligne_commande JOIN commande ON ligne_commande.id_cmd = commande.id_cmd JOIN produit ON ligne_commande.id_prod = produit.id_prod;',
    explanation: 'Relie chaque ligne de commande au client et au produit acheté.',
    xp: 40
  },
  {
    id: 'sql-68',
    concept: 'JOIN',
    diff: 'Avancé',
    prompt: 'Affichez le nom_prod, la quantite et le prix_unit pour chaque ligne de commande.',
    hint: 'Joignez ligne_commande et produit sur id_prod.',
    solution: 'SELECT produit.nom_prod, ligne_commande.quantite, ligne_commande.prix_unit FROM ligne_commande JOIN produit ON ligne_commande.id_prod = produit.id_prod;',
    explanation: 'Associe chaque ligne de commande au nom du produit correspondant.',
    xp: 35
  },
  {
    id: 'sql-69',
    concept: 'GROUP BY',
    diff: 'Avancé',
    prompt: 'Calculez la quantité totale vendue (SUM(quantite)) par id_prod dans ligne_commande.',
    hint: 'Utilisez SUM(quantite) avec GROUP BY id_prod.',
    solution: 'SELECT id_prod, SUM(quantite) FROM ligne_commande GROUP BY id_prod;',
    explanation: 'Agrège les quantités commandées pour chaque produit.',
    xp: 35
  },
  {
    id: 'sql-70',
    concept: 'WHERE',
    diff: 'Débutant',
    prompt: 'Affichez toutes les lignes de la table utilisateur.',
    hint: 'Utilisez SELECT * FROM utilisateur;',
    solution: 'SELECT * FROM utilisateur;',
    explanation: 'Affiche l’intégralité des enregistrements de la table utilisateur.',
    xp: 20
  },
  {
    id: 'sql-71',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Affichez le Nom, le Prenom et l’Age des utilisateurs dont l’Age est inférieur à 30.',
    hint: 'Utilisez WHERE Age < 30.',
    solution: 'SELECT Nom, Prenom, Age FROM utilisateur WHERE Age < 30;',
    explanation: 'Filtre les utilisateurs de moins de 30 ans.',
    xp: 25
  },
  {
    id: 'sql-72',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Comptez le nombre d’utilisateurs (COUNT(*)) par Ville dans la table utilisateur.',
    hint: 'Utilisez COUNT(*) avec GROUP BY Ville.',
    solution: 'SELECT Ville, COUNT(*) FROM utilisateur GROUP BY Ville;',
    explanation: 'Répartit les utilisateurs par ville.',
    xp: 30
  },
  {
    id: 'sql-73',
    concept: 'ORDER BY',
    diff: 'Intermédiaire',
    prompt: 'Affichez le Nom, le Prenom et l’Age des utilisateurs triés par Age décroissant.',
    hint: 'Utilisez ORDER BY Age DESC.',
    solution: 'SELECT Nom, Prenom, Age FROM utilisateur ORDER BY Age DESC;',
    explanation: 'Trie les utilisateurs du plus âgé au plus jeune.',
    xp: 25
  },
  {
    id: 'sql-74',
    concept: 'JOIN',
    diff: 'Expert',
    prompt: 'Affichez le client, le statut_cmd, le nom_prod et le prix_unit des commandes.',
    hint: 'Joignez ligne_commande avec commande et produit.',
    solution: 'SELECT commande.client, commande.statut_cmd, produit.nom_prod, ligne_commande.prix_unit FROM ligne_commande JOIN commande ON ligne_commande.id_cmd = commande.id_cmd JOIN produit ON ligne_commande.id_prod = produit.id_prod;',
    explanation: 'Affiche une vue détaillée des commandes, de leur statut et des produits.',
    xp: 45
  },
  {
    id: 'sql-75',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez le titre, l’annee et le genre de tous les livres de la table livre.',
    hint: 'Utilisez SELECT titre, annee, genre FROM livre;',
    solution: 'SELECT titre, annee, genre FROM livre;',
    explanation: 'Projette les informations descriptives principales des livres.',
    xp: 20
  },
  {
    id: 'sql-76',
    concept: 'WHERE',
    diff: 'Débutant',
    prompt: "Affichez les livres dont le genre est 'Roman' dans la table livre.",
    hint: "Filtrez avec WHERE genre = 'Roman'.",
    solution: "SELECT * FROM livre WHERE genre = 'Roman';",
    explanation: 'Filtre les ouvrages appartenant au genre Roman.',
    xp: 20
  },
  {
    id: 'sql-77',
    concept: 'WHERE',
    diff: 'Débutant',
    prompt: 'Affichez le titre et l’annee des livres publiés avant 1900.',
    hint: 'Utilisez WHERE annee < 1900.',
    solution: 'SELECT titre, annee FROM livre WHERE annee < 1900;',
    explanation: 'Filtre les livres antérieurs à l’année 1900.',
    xp: 20
  },
  {
    id: 'sql-78',
    concept: 'ORDER BY',
    diff: 'Débutant',
    prompt: 'Affichez le titre et l’annee des livres triés par annee croissante.',
    hint: 'Utilisez ORDER BY annee ASC.',
    solution: 'SELECT titre, annee FROM livre ORDER BY annee ASC;',
    explanation: 'Classe les livres par ordre chronologique de parution.',
    xp: 20
  },
  {
    id: 'sql-79',
    concept: 'ORDER BY',
    diff: 'Intermédiaire',
    prompt: 'Affichez le titre et l’annee des livres triés par annee décroissante.',
    hint: 'Utilisez ORDER BY annee DESC.',
    solution: 'SELECT titre, annee FROM livre ORDER BY annee DESC;',
    explanation: 'Trie les livres du plus récent au plus ancien.',
    xp: 25
  },
  {
    id: 'sql-80',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Comptez le nombre de livres (COUNT(*)) par genre dans la table livre.',
    hint: 'Utilisez COUNT(*) avec GROUP BY genre.',
    solution: 'SELECT genre, COUNT(*) FROM livre GROUP BY genre;',
    explanation: 'Compte le nombre d’ouvrages disponibles par genre littéraire.',
    xp: 30
  },
  {
    id: 'sql-81',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Comptez le nombre de livres (COUNT(*)) par auteur (id_auteur) dans la table livre.',
    hint: 'Utilisez COUNT(*) avec GROUP BY id_auteur.',
    solution: 'SELECT id_auteur, COUNT(*) FROM livre GROUP BY id_auteur;',
    explanation: 'Dénombre les livres enregistrés pour chaque identifiant d’auteur.',
    xp: 30
  },
  {
    id: 'sql-82',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez toutes les colonnes de la table auteur.',
    hint: 'Utilisez SELECT * FROM auteur;',
    solution: 'SELECT * FROM auteur;',
    explanation: 'Affiche la liste complète des auteurs.',
    xp: 20
  },
  {
    id: 'sql-83',
    concept: 'WHERE',
    diff: 'Débutant',
    prompt: "Affichez le nom_auteur et le prenom_auteur des auteurs de nationalité 'France'.",
    hint: "Filtrez avec WHERE pays_auteur = 'France'.",
    solution: "SELECT nom_auteur, prenom_auteur FROM auteur WHERE pays_auteur = 'France';",
    explanation: 'Filtre les auteurs selon leur pays.',
    xp: 20
  },
  {
    id: 'sql-84',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez le lecteur, la date_emprunt et rendu de tous les emprunts.',
    hint: 'Utilisez SELECT lecteur, date_emprunt, rendu FROM emprunt;',
    solution: 'SELECT lecteur, date_emprunt, rendu FROM emprunt;',
    explanation: 'Projette les informations essentielles des emprunts.',
    xp: 20
  },
  {
    id: 'sql-85',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Listez les emprunts non encore rendus (rendu = 0) dans la table emprunt.',
    hint: 'Filtrez avec WHERE rendu = 0.',
    solution: 'SELECT * FROM emprunt WHERE rendu = 0;',
    explanation: 'Identifie les emprunts toujours en cours.',
    xp: 25
  },
  {
    id: 'sql-86',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Listez les emprunts déjà rendus (rendu = 1) dans la table emprunt.',
    hint: 'Filtrez avec WHERE rendu = 1.',
    solution: 'SELECT * FROM emprunt WHERE rendu = 1;',
    explanation: 'Filtre les emprunts restitués.',
    xp: 25
  },
  {
    id: 'sql-87',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Comptez le nombre d’emprunts (COUNT(*)) par lecteur dans la table emprunt.',
    hint: 'Utilisez COUNT(*) avec GROUP BY lecteur.',
    solution: 'SELECT lecteur, COUNT(*) FROM emprunt GROUP BY lecteur;',
    explanation: 'Calcule le nombre d’emprunts effectués par chaque lecteur.',
    xp: 30
  },
  {
    id: 'sql-88',
    concept: 'JOIN',
    diff: 'Avancé',
    prompt: 'Affichez le titre du livre, son genre, le nom_auteur et le prenom_auteur.',
    hint: 'Joignez livre et auteur sur livre.id_auteur = auteur.id_auteur.',
    solution: 'SELECT livre.titre, livre.genre, auteur.nom_auteur, auteur.prenom_auteur FROM livre JOIN auteur ON livre.id_auteur = auteur.id_auteur;',
    explanation: 'Associe chaque livre au nom et prénom complets de son auteur.',
    xp: 35
  },
  {
    id: 'sql-89',
    concept: 'JOIN',
    diff: 'Avancé',
    prompt: 'Affichez le lecteur, le titre du livre et la date_emprunt pour les emprunts non rendus (rendu = 0).',
    hint: 'Joignez emprunt et livre sur id_livre puis filtrez emprunt.rendu = 0.',
    solution: 'SELECT emprunt.lecteur, livre.titre, emprunt.date_emprunt FROM emprunt JOIN livre ON emprunt.id_livre = livre.id_livre WHERE emprunt.rendu = 0;',
    explanation: 'Combine jointure emprunt/livre et filtre sur les livres non rendus.',
    xp: 40
  },
  {
    id: 'sql-90',
    concept: 'JOIN',
    diff: 'Expert',
    prompt: 'Affichez le titre du livre, le nom_auteur et le lecteur pour chaque emprunt.',
    hint: 'Joignez emprunt avec livre (id_livre) et livre avec auteur (id_auteur).',
    solution: 'SELECT livre.titre, auteur.nom_auteur, emprunt.lecteur FROM emprunt JOIN livre ON emprunt.id_livre = livre.id_livre JOIN auteur ON livre.id_auteur = auteur.id_auteur;',
    explanation: 'Jointure triple reliant l’emprunt, le livre et son auteur.',
    xp: 45
  },
  {
    id: 'sql-91',
    concept: 'ORDER BY',
    diff: 'Intermédiaire',
    prompt: 'Affichez le lecteur et la date_emprunt triés par date_emprunt décroissante.',
    hint: 'Utilisez ORDER BY date_emprunt DESC.',
    solution: 'SELECT lecteur, date_emprunt FROM emprunt ORDER BY date_emprunt DESC;',
    explanation: 'Affiche les emprunts du plus récent au plus ancien.',
    xp: 25
  },
  {
    id: 'sql-92',
    concept: 'WHERE',
    diff: 'Expert',
    prompt: "Affichez le titre et l’annee des livres écrits par l'auteur d'id_auteur = 1 après 1830.",
    hint: 'Combinez id_auteur = 1 AND annee > 1830.',
    solution: 'SELECT titre, annee FROM livre WHERE id_auteur = 1 AND annee > 1830;',
    explanation: 'Filtre sur l’auteur et la date de publication.',
    xp: 35
  },
  {
    id: 'sql-93',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez le nom_etud, le prenom_etud, la promo et la moyenne de tous les étudiants.',
    hint: 'Utilisez SELECT nom_etud, prenom_etud, promo, moyenne FROM etudiant;',
    solution: 'SELECT nom_etud, prenom_etud, promo, moyenne FROM etudiant;',
    explanation: 'Projette les informations principales des étudiants.',
    xp: 20
  },
  {
    id: 'sql-94',
    concept: 'WHERE',
    diff: 'Débutant',
    prompt: 'Affichez les étudiants dont la moyenne est supérieure ou égale à 14.',
    hint: 'Utilisez WHERE moyenne >= 14.',
    solution: 'SELECT * FROM etudiant WHERE moyenne >= 14;',
    explanation: 'Filtre les étudiants ayant au moins 14 de moyenne.',
    xp: 20
  },
  {
    id: 'sql-95',
    concept: 'WHERE',
    diff: 'Débutant',
    prompt: "Affichez le nom_etud, le prenom_etud et la moyenne des étudiants de la promo 'BTS SIO 2'.",
    hint: "Filtrez avec WHERE promo = 'BTS SIO 2'.",
    solution: "SELECT nom_etud, prenom_etud, moyenne FROM etudiant WHERE promo = 'BTS SIO 2';",
    explanation: 'Filtre les étudiants d’une promotion donnée.',
    xp: 20
  },
  {
    id: 'sql-96',
    concept: 'ORDER BY',
    diff: 'Débutant',
    prompt: 'Affichez le nom_etud et la moyenne des étudiants triés par moyenne croissante.',
    hint: 'Utilisez ORDER BY moyenne ASC.',
    solution: 'SELECT nom_etud, moyenne FROM etudiant ORDER BY moyenne ASC;',
    explanation: 'Trie les étudiants de la moyenne la plus faible à la plus élevée.',
    xp: 20
  },
  {
    id: 'sql-97',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Calculez la moyenne générale (AVG(moyenne)) par promo dans la table etudiant.',
    hint: 'Utilisez AVG(moyenne) avec GROUP BY promo.',
    solution: 'SELECT promo, AVG(moyenne) FROM etudiant GROUP BY promo;',
    explanation: 'Calcule la moyenne des moyennes par promotion.',
    xp: 30
  },
  {
    id: 'sql-98',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Comptez le nombre d’étudiants (COUNT(*)) par promo dans la table etudiant.',
    hint: 'Utilisez COUNT(*) avec GROUP BY promo.',
    solution: 'SELECT promo, COUNT(*) FROM etudiant GROUP BY promo;',
    explanation: 'Compte l’effectif étudiant par promotion.',
    xp: 30
  },
  {
    id: 'sql-99',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez l’intitule, les credits et le volume_h de tous les cours.',
    hint: 'Utilisez SELECT intitule, credits, volume_h FROM cours;',
    solution: 'SELECT intitule, credits, volume_h FROM cours;',
    explanation: 'Projette les caractéristiques de chaque cours.',
    xp: 20
  },
  {
    id: 'sql-100',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Affichez les cours dont le volume_h est supérieur ou égal à 48.',
    hint: 'Utilisez WHERE volume_h >= 48.',
    solution: 'SELECT * FROM cours WHERE volume_h >= 48;',
    explanation: 'Filtre les cours ayant un volume horaire d’au moins 48h.',
    xp: 25
  },
  {
    id: 'sql-101',
    concept: 'ORDER BY',
    diff: 'Intermédiaire',
    prompt: 'Affichez l’intitule et le volume_h des cours triés par volume_h décroissant.',
    hint: 'Utilisez ORDER BY volume_h DESC.',
    solution: 'SELECT intitule, volume_h FROM cours ORDER BY volume_h DESC;',
    explanation: 'Trie les cours du plus gros volume horaire au plus petit.',
    xp: 25
  },
  {
    id: 'sql-102',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Calculez la note maximale (MAX(note)) par id_cours dans la table inscription.',
    hint: 'Utilisez MAX(note) avec GROUP BY id_cours.',
    solution: 'SELECT id_cours, MAX(note) FROM inscription GROUP BY id_cours;',
    explanation: 'Récupère la meilleure note obtenue pour chaque cours.',
    xp: 30
  },
  {
    id: 'sql-103',
    concept: 'GROUP BY',
    diff: 'Intermédiaire',
    prompt: 'Calculez la note minimale (MIN(note)) par id_cours dans la table inscription.',
    hint: 'Utilisez MIN(note) avec GROUP BY id_cours.',
    solution: 'SELECT id_cours, MIN(note) FROM inscription GROUP BY id_cours;',
    explanation: 'Récupère la note la plus basse enregistrée pour chaque cours.',
    xp: 30
  },
  {
    id: 'sql-104',
    concept: 'JOIN',
    diff: 'Avancé',
    prompt: 'Affichez le nom_etud, le prenom_etud et la note de chaque inscription (jointure inscription et etudiant).',
    hint: 'Joignez inscription et etudiant sur id_etud.',
    solution: 'SELECT etudiant.nom_etud, etudiant.prenom_etud, inscription.note FROM inscription JOIN etudiant ON inscription.id_etud = etudiant.id_etud;',
    explanation: 'Associe chaque note d’inscription à l’identité de l’étudiant.',
    xp: 35
  },
  {
    id: 'sql-105',
    concept: 'JOIN',
    diff: 'Avancé',
    prompt: 'Affichez l’intitule du cours et la note pour chaque inscription (jointure inscription et cours).',
    hint: 'Joignez inscription et cours sur id_cours.',
    solution: 'SELECT cours.intitule, inscription.note FROM inscription JOIN cours ON inscription.id_cours = cours.id_cours;',
    explanation: 'Associe chaque note au cours correspondant.',
    xp: 35
  },
  {
    id: 'sql-106',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Affichez les inscriptions dont la note est supérieure ou égale à 15.',
    hint: 'Utilisez WHERE note >= 15.',
    solution: 'SELECT * FROM inscription WHERE note >= 15;',
    explanation: 'Filtre les notes égales ou supérieures à 15.',
    xp: 25
  },
  {
    id: 'sql-107',
    concept: 'JOIN',
    diff: 'Expert',
    prompt: 'Affichez le nom_etud, la promo, l’intitule du cours et la note pour les notes >= 14.',
    hint: 'Joignez inscription, etudiant et cours puis filtrez inscription.note >= 14.',
    solution: 'SELECT etudiant.nom_etud, etudiant.promo, cours.intitule, inscription.note FROM inscription JOIN etudiant ON inscription.id_etud = etudiant.id_etud JOIN cours ON inscription.id_cours = cours.id_cours WHERE inscription.note >= 14;',
    explanation: 'Combine jointure triple et filtre sur la note.',
    xp: 45
  },
  {
    id: 'sql-108',
    concept: 'GROUP BY',
    diff: 'Avancé',
    prompt: 'Comptez le nombre d’inscriptions (COUNT(*)) par id_etud dans la table inscription.',
    hint: 'Utilisez COUNT(*) avec GROUP BY id_etud.',
    solution: 'SELECT id_etud, COUNT(*) FROM inscription GROUP BY id_etud;',
    explanation: 'Compte le nombre de cours suivis par chaque étudiant.',
    xp: 35
  },
  {
    id: 'sql-109',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez toutes les colonnes de la table agence.',
    hint: 'Utilisez SELECT * FROM agence;',
    solution: 'SELECT * FROM agence;',
    explanation: 'Liste toutes les colonnes et lignes de la table agence.',
    xp: 20
  },
  {
    id: 'sql-110',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez le nom_dept et le responsable de tous les départements.',
    hint: 'Utilisez SELECT nom_dept, responsable FROM departement;',
    solution: 'SELECT nom_dept, responsable FROM departement;',
    explanation: 'Projette le nom et le responsable de chaque département.',
    xp: 20
  },
  {
    id: 'sql-111',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Affichez les départements dont le budget est supérieur ou égal à 90000.',
    hint: 'Utilisez WHERE budget >= 90000.',
    solution: 'SELECT * FROM departement WHERE budget >= 90000;',
    explanation: 'Filtre les départements ayant un budget d’au moins 90000.',
    xp: 25
  },
  {
    id: 'sql-112',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez toutes les lignes de la table affectation.',
    hint: 'Utilisez SELECT * FROM affectation;',
    solution: 'SELECT * FROM affectation;',
    explanation: 'Affiche l’ensemble des affectations d’heures sur projets.',
    xp: 20
  },
  {
    id: 'sql-113',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Affichez les affectations dont le nombre d’heures est supérieur à 100.',
    hint: 'Utilisez WHERE heures > 100.',
    solution: 'SELECT * FROM affectation WHERE heures > 100;',
    explanation: 'Filtre les affectations dépassant 100 heures.',
    xp: 25
  },
  {
    id: 'sql-114',
    concept: 'ORDER BY',
    diff: 'Intermédiaire',
    prompt: 'Affichez les affectations triées par heures décroissantes.',
    hint: 'Utilisez ORDER BY heures DESC.',
    solution: 'SELECT * FROM affectation ORDER BY heures DESC;',
    explanation: 'Classe les affectations de la plus lourde à la plus légère.',
    xp: 25
  },
  {
    id: 'sql-115',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez toutes les lignes de la table produit.',
    hint: 'Utilisez SELECT * FROM produit;',
    solution: 'SELECT * FROM produit;',
    explanation: 'Affiche l’ensemble des produits du catalogue.',
    xp: 20
  },
  {
    id: 'sql-116',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez toutes les lignes de la table commande.',
    hint: 'Utilisez SELECT * FROM commande;',
    solution: 'SELECT * FROM commande;',
    explanation: 'Affiche l’ensemble des commandes enregistrées.',
    xp: 20
  },
  {
    id: 'sql-117',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez toutes les lignes de la table ligne_commande.',
    hint: 'Utilisez SELECT * FROM ligne_commande;',
    solution: 'SELECT * FROM ligne_commande;',
    explanation: 'Affiche toutes les lignes détaillées des commandes.',
    xp: 20
  },
  {
    id: 'sql-118',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Affichez les lignes de commande dont le prix_unit est supérieur à 70.',
    hint: 'Utilisez WHERE prix_unit > 70.',
    solution: 'SELECT * FROM ligne_commande WHERE prix_unit > 70;',
    explanation: 'Filtre les lignes de commande au prix unitaire supérieur à 70.',
    xp: 25
  },
  {
    id: 'sql-119',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez toutes les lignes de la table livre.',
    hint: 'Utilisez SELECT * FROM livre;',
    solution: 'SELECT * FROM livre;',
    explanation: 'Affiche tous les livres présents dans la base.',
    xp: 20
  },
  {
    id: 'sql-120',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez toutes les lignes de la table emprunt.',
    hint: 'Utilisez SELECT * FROM emprunt;',
    solution: 'SELECT * FROM emprunt;',
    explanation: 'Affiche l’historique complet des emprunts.',
    xp: 20
  },
  {
    id: 'sql-121',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez toutes les lignes de la table etudiant.',
    hint: 'Utilisez SELECT * FROM etudiant;',
    solution: 'SELECT * FROM etudiant;',
    explanation: 'Affiche la liste complète des étudiants.',
    xp: 20
  },
  {
    id: 'sql-122',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez toutes les lignes de la table cours.',
    hint: 'Utilisez SELECT * FROM cours;',
    solution: 'SELECT * FROM cours;',
    explanation: 'Affiche tous les cours disponibles.',
    xp: 20
  },
  {
    id: 'sql-123',
    concept: 'SELECT',
    diff: 'Débutant',
    prompt: 'Affichez toutes les lignes de la table inscription.',
    hint: 'Utilisez SELECT * FROM inscription;',
    solution: 'SELECT * FROM inscription;',
    explanation: 'Affiche toutes les inscriptions et notes associées.',
    xp: 20
  },
  {
    id: 'sql-124',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Affichez les achats effectués à partir de la date 2012-06-01 dans la table achat.',
    hint: "Utilisez WHERE date >= '2012-06-01'.",
    solution: "SELECT * FROM achat WHERE date >= '2012-06-01';",
    explanation: 'Filtre les achats postérieurs ou égaux à la date indiquée.',
    xp: 25
  },
  {
    id: 'sql-125',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Affichez les commandes dont le total_cmd est supérieur à 120.',
    hint: 'Utilisez WHERE total_cmd > 120.',
    solution: 'SELECT * FROM commande WHERE total_cmd > 120;',
    explanation: 'Filtre les commandes d’un montant total supérieur à 120.',
    xp: 25
  },
  {
    id: 'sql-126',
    concept: 'ORDER BY',
    diff: 'Intermédiaire',
    prompt: 'Affichez le client, la date_cmd et le total_cmd des commandes triés par total_cmd décroissant.',
    hint: 'Utilisez ORDER BY total_cmd DESC.',
    solution: 'SELECT client, date_cmd, total_cmd FROM commande ORDER BY total_cmd DESC;',
    explanation: 'Trie les commandes du montant total le plus élevé au plus faible.',
    xp: 25
  },
  {
    id: 'sql-127',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: 'Affichez les étudiants dont la moyenne est inférieure à 13.',
    hint: 'Utilisez WHERE moyenne < 13.',
    solution: 'SELECT * FROM etudiant WHERE moyenne < 13;',
    explanation: 'Repère les étudiants ayant une moyenne inférieure à 13.',
    xp: 25
  },
  {
    id: 'sql-128',
    concept: 'ORDER BY',
    diff: 'Intermédiaire',
    prompt: 'Affichez l’intitule et les credits des cours triés par credits décroissants.',
    hint: 'Utilisez ORDER BY credits DESC.',
    solution: 'SELECT intitule, credits FROM cours ORDER BY credits DESC;',
    explanation: 'Trie les cours selon le nombre de crédits.',
    xp: 25
  },
  {
    id: 'sql-129',
    concept: 'WHERE',
    diff: 'Intermédiaire',
    prompt: "Affichez le nom_auteur et le pays_auteur des auteurs dont le pays_auteur n'est pas 'France'.",
    hint: "Utilisez WHERE pays_auteur <> 'France'.",
    solution: "SELECT nom_auteur, pays_auteur FROM auteur WHERE pays_auteur <> 'France';",
    explanation: 'Filtre les auteurs étrangers à la France.',
    xp: 25
  },
  {
    id: 'sql-130',
    concept: 'JOIN',
    diff: 'Expert',
    prompt: 'Affichez le titre du projet, le budget_proj et le nom_dept du département.',
    hint: 'Joignez projet et departement sur projet.id_dept = departement.id_dept.',
    solution: 'SELECT projet.titre, projet.budget_proj, departement.nom_dept FROM projet JOIN departement ON projet.id_dept = departement.id_dept;',
    explanation: 'Croise les projets, leurs budgets et le nom de leur département.',
    xp: 40
  }
];

function getAllSqlTemplates() {
  return [...SQL_TEMPLATES, ...EXTRA_KIT_SQL_TEMPLATES, ...MASSIVE_SQL_TEMPLATES];
}

function extractReferencedTables(sql) {
  const found = new Set();
  const re = /\b(?:FROM|JOIN)\s+([a-zA-Z_][a-zA-Z0-9_]*)/gi;
  let match;
  while ((match = re.exec(String(sql || ''))) !== null) {
    found.add(match[1].toLowerCase());
  }
  return [...found];
}

function isSqlCompatibleWithActiveKit(sql) {
  const activeTables = new Set(Object.keys(dbRows || {}).map((t) => t.toLowerCase()));
  const refs = extractReferencedTables(sql);
  if (!refs.length) return false;
  return refs.every((tbl) => activeTables.has(tbl));
}

const DDL_EXERCISES = [
  {
    id: 'ddl-1',
    cat: 'INSERT',
    diff: 'Débutant',
    prompt: "Ajoutez un achat pour 'Simon' d'un tarif de 85 à la date '2012-12-10' (id = 6).",
    hint: "INSERT INTO achat (id, client, tarif, date) VALUES (6, 'Simon', 85, '2012-12-10');",
    solution: "INSERT INTO achat (id, client, tarif, date) VALUES (6, 'Simon', 85, '2012-12-10');",
    explanation: 'INSERT INTO ajoute une nouvelle ligne dans la table cible.',
    xp: 25
  },
  {
    id: 'ddl-2',
    cat: 'UPDATE',
    diff: 'Débutant',
    prompt: 'Augmentez le Salaire de 100 pour l’employé dont Id = 3.',
    hint: 'UPDATE employer SET Salaire = Salaire + 100 WHERE Id = 3;',
    solution: 'UPDATE employer SET Salaire = Salaire + 100 WHERE Id = 3;',
    explanation: 'UPDATE ... SET modifie les colonnes des lignes qui vérifient WHERE.',
    xp: 25
  },
  {
    id: 'ddl-3',
    cat: 'DELETE',
    diff: 'Intermédiaire',
    prompt: 'Supprimez de la table achat les lignes dont le tarif est inférieur à 25.',
    hint: 'DELETE FROM achat WHERE tarif < 25;',
    solution: 'DELETE FROM achat WHERE tarif < 25;',
    explanation: 'DELETE FROM supprime uniquement les lignes correspondant à la clause WHERE.',
    xp: 30
  },
  {
    id: 'ddl-4',
    cat: 'CREATE / ALTER',
    diff: 'Intermédiaire',
    prompt: 'Écrivez une instruction CREATE TABLE Projet (id INT PRIMARY KEY, titre VARCHAR(100) NOT NULL).',
    hint: 'Utilisez CREATE TABLE Projet (...) avec PRIMARY KEY et NOT NULL.',
    solution: 'CREATE TABLE Projet (id INT PRIMARY KEY, titre VARCHAR(100) NOT NULL);',
    explanation: 'CREATE TABLE définit une nouvelle table et ses contraintes d’intégrité.',
    xp: 30
  }
];

const MODEL_SCENARIOS = [
  {
    id: 'sc-biblio',
    title: 'Bibliothèque municipale',
    theme: 'MCD → MLD → SQL',
    brief: 'Un lecteur peut emprunter plusieurs exemplaires de livres. Chaque livre appartient à un auteur.',
    mcd: {
      entities: [
        { name: 'AUTEUR', attrs: ['id_auteur (PK)', 'nom', 'nationalite'] },
        { name: 'LIVRE', attrs: ['id_livre (PK)', 'titre', 'annee', '#id_auteur'] }
      ],
      relation: { name: 'ÉCRIRE', card1: '1,1', card2: '0,n' }
    },
    step1Questions: [
      {
        q: 'Où place-t-on la clé étrangère id_auteur dans le MLD ?',
        options: ['Dans LIVRE', 'Dans AUTEUR', 'Dans une table séparée'],
        answer: 0
      },
      {
        q: 'Quelle cardinalité maximale correspond à « un livre a un seul auteur » ?',
        options: ['1,n', '1,1', '0,n'],
        answer: 1
      }
    ],
    mldHint: 'AUTEUR(id_auteur, nom, nationalite) — LIVRE(id_livre, titre, annee, #id_auteur)',
    sqlStarter: 'CREATE TABLE Auteur (\n  id_auteur INT PRIMARY KEY,\n  nom VARCHAR(100) NOT NULL\n);\n\nCREATE TABLE Livre (\n  id_livre INT PRIMARY KEY,\n  titre VARCHAR(100) NOT NULL,\n  id_auteur INT,\n  FOREIGN KEY (id_auteur) REFERENCES Auteur(id_auteur)\n);'
  },
  {
    id: 'sc-boutique',
    title: 'Commandes & Produits',
    theme: 'MCD → MLD → SQL',
    brief: 'Un client passe des commandes contenant plusieurs produits avec une quantité.',
    mcd: {
      entities: [
        { name: 'CLIENT', attrs: ['id_client (PK)', 'nom', 'email'] },
        { name: 'COMMANDE', attrs: ['id_cmd (PK)', 'date_cmd', '#id_client'] }
      ],
      relation: { name: 'PASSER', card1: '0,n', card2: '1,1' }
    },
    step1Questions: [
      {
        q: 'Quelle colonne référence CLIENT depuis COMMANDE ?',
        options: ['id_client', 'id_cmd', 'email'],
        answer: 0
      }
    ],
    mldHint: 'CLIENT(id_client, nom, email) — COMMANDE(id_cmd, date_cmd, #id_client)',
    sqlStarter: 'CREATE TABLE Client (\n  id_client INT PRIMARY KEY,\n  nom VARCHAR(100) NOT NULL\n);\n\nCREATE TABLE Commande (\n  id_cmd INT PRIMARY KEY,\n  date_cmd DATE,\n  id_client INT REFERENCES Client(id_client)\n);'
  }
];

const BADGES = [
  { id: 'mcd_pro', name: 'Analyste MCD', desc: 'Étape 1 de modélisation validée' },
  { id: 'mld_architect', name: 'Architecte MLD', desc: 'Schéma relationnel rédigé' },
  { id: 'ddl_builder', name: 'Bâtisseur DDL', desc: 'Script CREATE TABLE validé' }
];

const COURSE_LESSONS = [
  {
    domain: 'SQL',
    domainLabel: 'SQL',
    level: 'Débutant',
    title: 'SELECT, FROM & WHERE',
    summary: 'Sélectionner des colonnes et filtrer les lignes selon une condition.',
    points: [
      'SELECT choisit les colonnes ou * pour toutes les colonnes.',
      'WHERE filtre les lignes avant l’affichage ; attention aux valeurs NULL (IS NULL / IS NOT NULL).'
    ],
    codeExample: 'SELECT Nom, Ville FROM employer WHERE Age >= 40;'
  },
  {
    domain: 'SQL',
    domainLabel: 'SQL',
    level: 'Intermédiaire',
    title: 'Agrégations, GROUP BY & JOIN',
    summary: 'Calculer des totaux par groupe et croiser plusieurs tables.',
    points: [
      'COUNT, SUM, AVG, MIN et MAX résument un ensemble de lignes.',
      'JOIN ... ON associe les lignes via une clé étrangère.'
    ],
    codeExample: 'SELECT client, SUM(tarif) FROM achat GROUP BY client;'
  },
  {
    domain: 'CPP',
    domainLabel: 'C++ POO',
    level: 'Débutant',
    title: 'Classes, encapsulation & constructeurs',
    summary: 'Structurer les données privées et exposer une interface publique propre.',
    points: [
      'private protège les attributs ; public expose les méthodes.',
      'Utilisez const sur les méthodes qui ne modifient pas l’objet.'
    ],
    codeExample: 'class Compte {\nprivate:\n  double solde;\npublic:\n  explicit Compte(double s) : solde(s) {}\n  double getSolde() const { return solde; }\n};'
  },
  {
    domain: 'MICROPYTHON',
    domainLabel: 'MicroPython',
    level: 'Débutant',
    title: 'GPIO, PWM et temporisations non bloquantes',
    summary: 'Piloter des broches numériques et analogiques sur microcontrôleur.',
    points: [
      'machine.Pin configure les entrées/sorties numériques.',
      'machine.PWM contrôle la modulation de largeur d’impulsion.'
    ],
    codeExample: 'from machine import Pin\nimport time\nled = Pin(2, Pin.OUT)\nled.value(1)\ntime.sleep_ms(200)'
  },
  {
    domain: 'PYTHON',
    domainLabel: 'Python',
    level: 'Débutant',
    title: 'Fonctions, listes et compréhensions',
    summary: 'Écrire des fonctions claires et transformer des collections.',
    points: [
      'Définissez des fonctions courtes et structurées.',
      'Les compréhensions de listes filtrent et transforment en une expression.'
    ],
    codeExample: 'def pairs(nums):\n    return [n for n in nums if n % 2 == 0]'
  },
  {
    domain: 'WEB',
    domainLabel: 'HTML / CSS / JS',
    level: 'Débutant',
    title: 'DOM, événements et Fetch API',
    summary: 'Rendre une page interactive et charger des données asynchrones.',
    points: [
      'querySelector et addEventListener pilotent l’interface.',
      'async / await avec fetch gère les requêtes HTTP proprement.'
    ],
    codeExample: 'btn.addEventListener("click", () => {\n  box.classList.toggle("open");\n});'
  },
  {
    domain: 'PHPAJAX',
    domainLabel: 'PHP / AJAX',
    level: 'Intermédiaire',
    title: 'Endpoints JSON en PHP et appels fetch()',
    summary: 'Connecter un front-end JavaScript à un script PHP sécurisé.',
    points: [
      'Envoyez Content-Type: application/json avant json_encode().',
      'Utilisez PDO avec des requêtes préparées.'
    ],
    codeExample: '<?php\nheader("Content-Type: application/json");\necho json_encode(["ok" => true]);'
  },
  {
    domain: 'FLASK',
    domainLabel: 'Flask / Jinja2',
    level: 'Intermédiaire',
    title: 'Routes, JSON et templates Jinja2',
    summary: 'Créer des routes web et des endpoints REST légers avec Flask.',
    points: [
      '@app.route associe une URL et des méthodes HTTP à une fonction.',
      'jsonify() retourne une réponse JSON et render_template() rend le HTML.'
    ],
    codeExample: '@app.route("/api/ping")\ndef ping():\n    return jsonify({"status": "ok"})'
  }
];

const CODE_DOMAINS = {
  CPP: { label: 'C++ POO', desc: 'Classes, héritage, const-correctness et conteneurs STL.' },
  MICROPYTHON: { label: 'MicroPython', desc: 'Entrées/sorties Pin, PWM, capteurs et boucles embarquées.' },
  PYTHON: { label: 'Python', desc: 'Fonctions, structures de données et traitement de listes/dicts.' },
  WEB: { label: 'HTML / CSS / JS', desc: 'Mise en page responsive, manipulation du DOM et requêtes fetch.' },
  PHPAJAX: { label: 'PHP / AJAX', desc: 'API PHP renvoyant du JSON et consommation côté client.' },
  FLASK: { label: 'Flask / Jinja2', desc: 'Routes Flask, lecture JSON et rendu de templates Jinja2.' }
};

const CODE_TEMPLATES = [
  {
    id: 'cpp-1',
    domain: 'CPP',
    diff: 'Débutant',
    prompt: 'Écrivez une classe Rectangle avec largeur et hauteur privées et une méthode aire() const.',
    hint: 'Utilisez class Rectangle, private:, public: et const.',
    requiredTokens: ['CLASS', 'RECTANGLE', 'PRIVATE:', 'PUBLIC:', 'CONST'],
    solution: 'class Rectangle {\nprivate:\n  double largeur;\n  double hauteur;\npublic:\n  Rectangle(double l, double h) : largeur(l), hauteur(h) {}\n  double aire() const { return largeur * hauteur; }\n};',
    memo: 'class NomClasse {\nprivate:\n  int val;\npublic:\n  int getVal() const { return val; }\n};',
    explanation: 'Une méthode const garantit qu’elle ne modifie pas l’état de l’objet.',
    xp: 25
  },
  {
    id: 'mpy-1',
    domain: 'MICROPYTHON',
    diff: 'Débutant',
    prompt: 'Configurez la broche 2 en sortie avec Pin et allumez-la avec .value(1).',
    hint: 'Importez Pin depuis machine, créez Pin(2, Pin.OUT) et appelez .value(1).',
    requiredTokens: ['PIN', 'PIN.OUT', '.VALUE(1)'],
    solution: 'from machine import Pin\nimport time\n\nled = Pin(2, Pin.OUT)\nled.value(1)\ntime.sleep_ms(500)',
    memo: 'from machine import Pin\np = Pin(2, Pin.OUT)\np.value(1)',
    explanation: 'Pin(2, Pin.OUT) prépare la broche GPIO 2 en sortie numérique.',
    xp: 25
  },
  {
    id: 'py-1',
    domain: 'PYTHON',
    diff: 'Débutant',
    prompt: 'Écrivez une fonction moyenne(notes) qui retourne la moyenne d’une liste de nombres.',
    hint: 'Utilisez def moyenne(notes):, sum(notes) et len(notes).',
    requiredTokens: ['DEF MOYENNE', 'RETURN', 'SUM(', 'LEN('],
    solution: 'def moyenne(notes):\n    if not notes:\n        return 0\n    return sum(notes) / len(notes)',
    memo: 'def moyenne(notes):\n    return sum(notes) / len(notes)',
    explanation: 'sum() et len() permettent de calculer une moyenne simplement.',
    xp: 20
  },
  {
    id: 'web-1',
    domain: 'WEB',
    diff: 'Débutant',
    prompt: 'Sélectionnez un bouton avec document.querySelector et attachez un addEventListener("click", ...).',
    hint: 'Utilisez document.querySelector et addEventListener.',
    requiredTokens: ['DOCUMENT.QUERYSELECTOR', 'ADDEVENTLISTENER'],
    solution: 'const btn = document.querySelector("#actionBtn");\nbtn.addEventListener("click", () => {\n  console.log("Cliqué !");\n});',
    memo: 'const el = document.querySelector(".card");\nel.addEventListener("click", handler);',
    explanation: 'querySelector cible un élément du DOM et addEventListener réagit aux événements.',
    xp: 20
  },
  {
    id: 'php-1',
    domain: 'PHPAJAX',
    diff: 'Intermédiaire',
    prompt: 'Écrivez un script PHP qui définit l’en-tête Content-Type: application/json et encode un tableau avec json_encode.',
    hint: 'Utilisez <?php, header( et json_encode(.',
    requiredTokens: ['<?PHP', 'HEADER(', 'JSON_ENCODE('],
    solution: '<?php\nheader("Content-Type: application/json; charset=utf-8");\necho json_encode(["status" => "ok"]);',
    memo: '<?php\nheader("Content-Type: application/json");\necho json_encode($data);',
    explanation: 'Définir Content-Type: application/json informe le navigateur que la réponse est du JSON.',
    xp: 25
  },
  {
    id: 'flask-1',
    domain: 'FLASK',
    diff: 'Intermédiaire',
    prompt: 'Déclarez une route Flask avec @app.route("/api/items") retournant une réponse via jsonify.',
    hint: 'Utilisez @app.route et jsonify.',
    requiredTokens: ['@APP.ROUTE', 'DEF ', 'JSONIFY('],
    solution: '@app.route("/api/items", methods=["GET"])\ndef get_items():\n    return jsonify({"items": []})',
    memo: '@app.route("/api/status")\ndef status():\n    return jsonify({"ok": True})',
    explanation: 'jsonify sérialise un dictionnaire Python en réponse JSON Flask.',
    xp: 25
  }
];

const FONT_STYLES = {
  sans: {
    label: 'Moderne (Sans)',
    sans: 'Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    mono: '"JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    weight: '400',
    style: 'normal',
    letterSpacing: '0em',
    lineHeight: '1.5'
  },
  mono: {
    label: 'Code & Technique (Mono)',
    sans: '"JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    mono: '"JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    weight: '400',
    style: 'normal',
    letterSpacing: '-0.01em',
    lineHeight: '1.55'
  },
  serif: {
    label: 'Éditorial (Serif)',
    sans: 'Georgia, Cambria, "Times New Roman", Times, serif',
    mono: '"JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    weight: '400',
    style: 'normal',
    letterSpacing: '0em',
    lineHeight: '1.58'
  },
  rounded: {
    label: 'Doux & Arrondi',
    sans: '"Nunito", "Quicksand", "Trebuchet MS", system-ui, sans-serif',
    mono: '"JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    weight: '500',
    style: 'normal',
    letterSpacing: '0.01em',
    lineHeight: '1.55'
  },
  slab: {
    label: 'Atelier Slab',
    sans: '"Rockwell", "Roboto Slab", Georgia, serif',
    mono: '"JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    weight: '500',
    style: 'normal',
    letterSpacing: '0em',
    lineHeight: '1.52'
  },
  display: {
    label: 'Impact & Titres',
    sans: '"Arial Black", "Impact", system-ui, sans-serif',
    mono: '"JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    weight: '700',
    style: 'normal',
    letterSpacing: '0.015em',
    lineHeight: '1.45'
  }
};

const FONT_COLOR_PATTERNS = [
  {
    id: 'auto',
    label: 'Auto (Thème actif)',
    swatches: ['#38bdf8', '#c084fc', '#fbbf24'],
    apply: (root) => {
      root.classList.remove('font-pattern-prism');
      ['--tx', '--tx2', '--sky', '--ind', '--ok', '--warn', '--tok-kw', '--tok-str', '--tok-num']
        .forEach((v) => root.style.removeProperty(v));
    }
  },
  {
    id: 'contrast',
    label: 'Contraste Max (Blanc / Or)',
    swatches: ['#ffffff', '#fde047', '#38bdf8'],
    apply: (root) => {
      root.classList.remove('font-pattern-prism');
      root.style.setProperty('--tx', '#ffffff');
      root.style.setProperty('--tx2', '#e2e8f0');
      root.style.setProperty('--sky', '#fde047');
      root.style.setProperty('--tok-kw', '#fde047');
      root.style.setProperty('--tok-str', '#4ade80');
      root.style.setProperty('--tok-num', '#38bdf8');
    }
  },
  {
    id: 'aurora',
    label: 'Aurore Menthe & Glacier',
    swatches: ['#5eead4', '#7dd3fc'],
    apply: (root) => {
      root.classList.remove('font-pattern-prism');
      root.style.setProperty('--tx', '#ecfeff');
      root.style.setProperty('--tx2', '#99f6e4');
      root.style.setProperty('--sky', '#5eead4');
      root.style.setProperty('--ind', '#7dd3fc');
      root.style.setProperty('--tok-kw', '#5eead4');
      root.style.setProperty('--tok-str', '#7dd3fc');
      root.style.setProperty('--tok-num', '#fde68a');
    }
  },
  {
    id: 'sunset',
    label: 'Coucher Soleil (Corail / Ambre)',
    swatches: ['#fb7185', '#fbbf24', '#f472b6'],
    apply: (root) => {
      root.classList.remove('font-pattern-prism');
      root.style.setProperty('--tx', '#fff1f2');
      root.style.setProperty('--tx2', '#fecdd3');
      root.style.setProperty('--sky', '#fb7185');
      root.style.setProperty('--ind', '#fbbf24');
      root.style.setProperty('--tok-kw', '#fb7185');
      root.style.setProperty('--tok-str', '#fbbf24');
      root.style.setProperty('--tok-num', '#f472b6');
    }
  },
  {
    id: 'cyber',
    label: 'Néon Cyber (Cyan / Magenta)',
    swatches: ['#22d3ee', '#e879f9'],
    apply: (root) => {
      root.classList.remove('font-pattern-prism');
      root.style.setProperty('--tx', '#f0f9ff');
      root.style.setProperty('--tx2', '#bae6fd');
      root.style.setProperty('--sky', '#22d3ee');
      root.style.setProperty('--ind', '#e879f9');
      root.style.setProperty('--tok-kw', '#22d3ee');
      root.style.setProperty('--tok-str', '#e879f9');
      root.style.setProperty('--tok-num', '#facc15');
    }
  },
  {
    id: 'royal',
    label: 'Lavande & Or Royal',
    swatches: ['#c4b5fd', '#facc15'],
    apply: (root) => {
      root.classList.remove('font-pattern-prism');
      root.style.setProperty('--tx', '#faf5ff');
      root.style.setProperty('--tx2', '#e9d5ff');
      root.style.setProperty('--sky', '#c4b5fd');
      root.style.setProperty('--ind', '#facc15');
      root.style.setProperty('--tok-kw', '#c4b5fd');
      root.style.setProperty('--tok-str', '#facc15');
      root.style.setProperty('--tok-num', '#86efac');
    }
  },
  {
    id: 'copper',
    label: 'Terre & Cuivre Brut',
    swatches: ['#fdba74', '#f97316', '#fbbf24'],
    apply: (root) => {
      root.classList.remove('font-pattern-prism');
      root.style.setProperty('--tx', '#ffedd5');
      root.style.setProperty('--tx2', '#fed7aa');
      root.style.setProperty('--sky', '#fb923c');
      root.style.setProperty('--ind', '#fbbf24');
      root.style.setProperty('--tok-kw', '#fb923c');
      root.style.setProperty('--tok-str', '#fde047');
      root.style.setProperty('--tok-num', '#4ade80');
    }
  },
  {
    id: 'prism',
    label: 'Paterne Prisme Dégradé',
    swatches: ['#38bdf8', '#c084fc', '#4ade80', '#fbbf24'],
    apply: (root) => {
      root.classList.add('font-pattern-prism');
      root.style.setProperty('--tx', '#f8fafc');
      root.style.setProperty('--tx2', '#cbd5e1');
      root.style.setProperty('--sky', '#38bdf8');
      root.style.setProperty('--ind', '#c084fc');
      root.style.setProperty('--tok-kw', '#38bdf8');
      root.style.setProperty('--tok-str', '#4ade80');
      root.style.setProperty('--tok-num', '#fbbf24');
    }
  }
];

function rowsToSchema(dbRows) {
  const meta = {
    employer: { pk: 'Id', fk: { Ref: 'agence.Ref' } },
    achat: { pk: 'id', fk: {} },
    agence: { pk: 'Ref', fk: {} },
    utilisateur: { pk: 'Id', fk: {} },
    departement: { pk: 'id_dept', fk: {} },
    projet: { pk: 'id_projet', fk: { id_dept: 'departement.id_dept' } },
    affectation: { pk: 'id_aff', fk: { Id_employe: 'employer.Id', id_projet: 'projet.id_projet' } },
    produit: { pk: 'id_prod', fk: {} },
    commande: { pk: 'id_cmd', fk: {} },
    ligne_commande: { pk: 'id_ligne', fk: { id_cmd: 'commande.id_cmd', id_prod: 'produit.id_prod' } },
    auteur: { pk: 'id_auteur', fk: {} },
    livre: { pk: 'id_livre', fk: { id_auteur: 'auteur.id_auteur' } },
    emprunt: { pk: 'id_emp', fk: { id_livre: 'livre.id_livre' } },
    etudiant: { pk: 'id_etud', fk: {} },
    cours: { pk: 'id_cours', fk: {} },
    inscription: { pk: 'id_insc', fk: { id_etud: 'etudiant.id_etud', id_cours: 'cours.id_cours' } }
  };
  const tables = {};
  Object.entries(dbRows || {}).forEach(([tName, rows]) => {
    const first = rows[0] || {};
    const cols = Object.keys(first);
    const types = Object.fromEntries(
      cols.map((c) => [c, typeof first[c] === 'number' ? 'NUMBER' : 'TEXT'])
    );
    const m = meta[tName] || { pk: cols[0] || '', fk: {} };
    tables[tName] = { cols, types, pk: m.pk, fk: m.fk, rows };
  });
  return { tables };
}

function createInitialWampState() {
  const baseRows = buildFullDbRows();
  return {
    running: true,
    activeDb: 'cours_sql',
    activeTable: 'employer',
    activeTab: 'overview',
    databases: {
      cours_sql: rowsToSchema(baseRows),
      tp_entreprise: {
        tables: {
          departement: {
            cols: ['id_dept', 'nom_dept', 'budget'],
            types: { id_dept: 'NUMBER', nom_dept: 'TEXT', budget: 'NUMBER' },
            pk: 'id_dept',
            fk: {},
            rows: [
              { id_dept: 10, nom_dept: 'Informatique', budget: 120000 },
              { id_dept: 20, nom_dept: 'Commerce', budget: 95000 },
              { id_dept: 30, nom_dept: 'RH', budget: 60000 }
            ]
          },
          salarie: {
            cols: ['matricule', 'nom', 'poste', 'salaire', 'id_dept'],
            types: { matricule: 'NUMBER', nom: 'TEXT', poste: 'TEXT', salaire: 'NUMBER', id_dept: 'NUMBER' },
            pk: 'matricule',
            fk: { id_dept: 'departement.id_dept' },
            rows: [
              { matricule: 101, nom: 'Moreau', poste: 'Dev Fullstack', salaire: 3400, id_dept: 10 },
              { matricule: 102, nom: 'Leroy', poste: 'Admin BDD', salaire: 3800, id_dept: 10 },
              { matricule: 103, nom: 'Petit', poste: 'Commercial', salaire: 2750, id_dept: 20 }
            ]
          }
        }
      }
    }
  };
}

function normalizeGenMode(mode) {
  const val = String(mode || '').trim().toLowerCase();
  if (val === 'gemini' || val === 'local' || val === 'hybrid') return val;
  return 'hybrid';
}

function defaultState() {
  return {
    xp: 0,
    scoreOk: 0,
    scoreTotal: 0,
    streak: 0,
    solvedIds: [],
    solvedDdlIds: [],
    solvedCodeIds: [],
    badges: [],
    activeTab: 'sql',
    activeCodeDomain: 'CPP',
    courseLevel: 'Débutant',
    courseDomain: 'ALL',
    sidebarCollapsed: false,
    schemaCollapsed: false,
    collapsedTables: {},
    schemaKit: 'complet',
    diff: 'Toutes',
    concept: 'Toutes',
    genMode: 'hybrid',
    ddlCat: 'Toutes',
    codeDiff: 'Toutes',
    scenarioId: MODEL_SCENARIOS[0].id,
    modelStep: 1,
    mStep1Answers: {},
    mStep2Text: '',
    mStep3Text: '',
    ui: {
      theme: 'nuit-ardoise',
      scale: 100,
      fontSize: 15,
      fontStyle: 'sans',
      fontItalic: false,
      fontPattern: 'auto',
      fontColor: '',
      fontHue: null,
      examMode: false
    },
    wamp: createInitialWampState()
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    const base = defaultState();
    return {
      ...base,
      ...parsed,
      genMode: normalizeGenMode(parsed.genMode),
      schemaKit: SCHEMA_KITS[parsed.schemaKit] ? parsed.schemaKit : 'complet',
      collapsedTables: parsed.collapsedTables || {},
      ui: { ...base.ui, ...(parsed.ui || {}) },
      wamp: parsed.wamp && parsed.wamp.databases ? parsed.wamp : createInitialWampState()
    };
  } catch {
    return defaultState();
  }
}

let state = loadState();
let dbRows = getDbRowsForKit(state.schemaKit || 'complet');
let customDbActive = false;
let currentQ = null;
let currentDdl = null;
let currentCodeQ = null;
let aiAvailable = false;
let aiProviders = { gemini: false, cloudflare: false };
let isGeneratingAi = false;
let timerInterval = null;
let timerLeft = 90;
let currentUser = null;

const $ = (id) => document.getElementById(id);

function getUserKey(username) {
  return String(username || '').trim().toLowerCase();
}

function loadAccounts() {
  try {
    return JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || '{}');
  } catch {
    return {};
  }
}

function saveAccounts(accs) {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accs));
  } catch {
    // Stockage indisponible
  }
}

function loadSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveSession(userObj) {
  try {
    if (userObj) localStorage.setItem(SESSION_KEY, JSON.stringify(userObj));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    // Stockage indisponible
  }
}

function snapshotProgress() {
  return {
    xp: state.xp,
    scoreOk: state.scoreOk,
    scoreTotal: state.scoreTotal,
    streak: state.streak,
    solvedIds: [...(state.solvedIds || [])],
    solvedDdlIds: [...(state.solvedDdlIds || [])],
    solvedCodeIds: [...(state.solvedCodeIds || [])],
    badges: [...(state.badges || [])]
  };
}

function applyProgressSnapshot(prog) {
  if (!prog) return;
  state.xp = Number(prog.xp || 0);
  state.scoreOk = Number(prog.scoreOk || 0);
  state.scoreTotal = Number(prog.scoreTotal || 0);
  state.streak = Number(prog.streak || 0);
  state.solvedIds = Array.isArray(prog.solvedIds) ? [...prog.solvedIds] : [];
  state.solvedDdlIds = Array.isArray(prog.solvedDdlIds) ? [...prog.solvedDdlIds] : [];
  state.solvedCodeIds = Array.isArray(prog.solvedCodeIds) ? [...prog.solvedCodeIds] : [];
  state.badges = Array.isArray(prog.badges) ? [...prog.badges] : [];
  updateHeaderStats();
  renderBadges();
}

function syncAccountProgress() {
  if (!currentUser || !currentUser.username) return;
  const accounts = loadAccounts();
  const key = getUserKey(currentUser.username);
  if (accounts[key]) {
    accounts[key].progress = snapshotProgress();
    accounts[key].updatedAt = new Date().toISOString();
    saveAccounts(accounts);
  }
  if (currentUser.token) {
    fetch(`${AI_API_BASE}/api/progress`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${currentUser.token}`
      },
      body: JSON.stringify({ state: snapshotProgress() })
    }).catch(() => {});
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Stockage indisponible
  }
  syncAccountProgress();
}

function getLevelInfo(xp) {
  const level = Math.floor(xp / 100) + 1;
  const intoLevel = xp % 100;
  return { level, intoLevel, toNext: 100 - intoLevel };
}

function showAlert(msg) {
  const bar = $('alertBar');
  const txt = $('alertTxt');
  if (!bar || !txt) return;
  txt.textContent = msg;
  bar.classList.remove('hidden');
}

function hideAlert() {
  $('alertBar')?.classList.add('hidden');
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function setStatusBadge(el, solved, idleLabel = 'À résoudre', doneLabel = '✅ Déjà résolu') {
  if (!el) return;
  el.classList.add('status-badge');
  el.classList.toggle('done', Boolean(solved));
  el.textContent = solved ? doneLabel : idleLabel;
}

function highlightSqlTokens(sql) {
  const safe = escapeHtml(sql);
  const kwPattern = /\b(SELECT|DISTINCT|FROM|WHERE|AND|OR|BETWEEN|IN|LIKE|IS NOT NULL|IS NULL|ORDER BY|ASC|DESC|LIMIT|COUNT|AVG|SUM|MIN|MAX|GROUP BY|HAVING|INNER JOIN|LEFT JOIN|RIGHT JOIN|JOIN|ON|INSERT INTO|VALUES|UPDATE|SET|DELETE FROM|CREATE TABLE|ALTER TABLE|ADD COLUMN|MODIFY COLUMN|DROP COLUMN|PRIMARY KEY|FOREIGN KEY|REFERENCES|NOT NULL|UNIQUE|INT|VARCHAR|DECIMAL|FLOAT|DATE)\b/gi;
  return safe
    .replace(/('[^']*')/g, '<span class="tok-str">$1</span>')
    .replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="tok-num">$1</span>')
    .replace(kwPattern, (m) => `<span class="tok-kw">${m.toUpperCase()}</span>`);
}

/* ---------- SÉLECTEUR DE KIT DE SCHÉMAS DE BASE ---------- */
function applySchemaKit(kitKey, notify = false) {
  const safeKey = SCHEMA_KITS[kitKey] ? kitKey : 'complet';
  state.schemaKit = safeKey;
  dbRows = getDbRowsForKit(safeKey);
  customDbActive = false;
  saveState();
  syncSchemaKitControls();
  renderSchema();
  if (state.activeTab === 'ddl') {
    pickDdlQuestion();
  }
  if (notify) {
    const kit = SCHEMA_KITS[safeKey];
    showAlert(`Kit chargé : ${kit.label} — ${kit.desc}`);
  }
}

function syncSchemaKitControls() {
  const activeKey = SCHEMA_KITS[state.schemaKit] ? state.schemaKit : 'complet';
  document.querySelectorAll('[data-schemakit-select]').forEach((sel) => {
    if (sel.value !== activeKey) sel.value = activeKey;
  });
}

function ensureSchemaKitControls() {
  const schemaHead = $('schemaBtn')?.parentElement;
  if (schemaHead && !$('schemaKitSel')) {
    const sel = document.createElement('select');
    sel.id = 'schemaKitSel';
    sel.className = 'wamp-in';
    sel.setAttribute('data-schemakit-select', '1');
    sel.setAttribute('aria-label', 'Kit de schéma de base');
    sel.style.cssText = 'max-width:190px;font-size:.76rem;padding:4px 7px;';
    sel.innerHTML = Object.entries(SCHEMA_KITS)
      .map(([k, v]) => `<option value="${escapeHtml(k)}">${escapeHtml(v.label)}</option>`)
      .join('');
    schemaHead.insertBefore(sel, $('schemaBtn'));

    sel.addEventListener('change', (e) => {
      applySchemaKit(e.target.value, true);
      pickSqlQuestion(getDefaultEngineLabel());
    });
  }

  if ($('sqlFiltersBox') && !$('sqlKitFilterBox')) {
    const wrap = document.createElement('div');
    wrap.id = 'sqlKitFilterBox';
    wrap.style.marginTop = '8px';
    wrap.innerHTML = `
      <label class="lbl" for="sqlKitSel">KIT DE SCHÉMA ACTIF</label>
      <select id="sqlKitSel" data-schemakit-select="1">
        ${Object.entries(SCHEMA_KITS)
          .map(([k, v]) => `<option value="${escapeHtml(k)}">${escapeHtml(v.label)}</option>`)
          .join('')}
      </select>
    `;
    $('sqlFiltersBox').appendChild(wrap);
    $('sqlKitSel')?.addEventListener('change', (e) => {
      applySchemaKit(e.target.value, true);
      pickSqlQuestion(getDefaultEngineLabel());
    });
  }

  syncSchemaKitControls();
}

/* ---------- SÉLECTEUR DE MODE DE GÉNÉRATION (HYBRIDE / GEMINI / LOCAL) ---------- */
function syncGenModeControls() {
  const mode = normalizeGenMode(state.genMode);
  state.genMode = mode;
  document.querySelectorAll('[data-genmode-select]').forEach((sel) => {
    if (sel.value !== mode) sel.value = mode;
  });
  updateModePill();
}

function updateModePill() {
  const pill = $('modePill');
  if (!pill) return;
  const mode = normalizeGenMode(state.genMode);
  if (mode === 'local') {
    pill.textContent = '⚡ Mode Local (Gabarits)';
    return;
  }
  if (mode === 'gemini') {
    pill.textContent = aiProviders.gemini
      ? '✨ Mode Gemini (Direct)'
      : '⚠️ Mode Gemini (Repli)';
    return;
  }
  pill.textContent = aiAvailable
    ? '✨ IA hybride disponible'
    : '⚡ Mode Local (Moteur SQL)';
}

function getDefaultEngineLabel() {
  const mode = normalizeGenMode(state.genMode);
  if (mode === 'local') return 'Local';
  if (mode === 'gemini') return aiProviders.gemini ? 'Gemini' : 'Local';
  return aiAvailable ? 'Hybride IA' : 'Local';
}

function ensureGenModeSelectors() {
  const buildSelectHtml = (id) => `
    <div style="margin-top:8px;">
      <label class="lbl" for="${id}">MODE DE GÉNÉRATION</label>
      <select id="${id}" data-genmode-select="1">
        <option value="hybrid">Hybride (Gemini + Workers AI + Local)</option>
        <option value="gemini">Gemini uniquement (avec repli local)</option>
        <option value="local">Local uniquement (sans IA)</option>
      </select>
    </div>
  `;

  if ($('sqlFiltersBox') && !$('sqlGenModeSel')) {
    const wrap = document.createElement('div');
    wrap.innerHTML = buildSelectHtml('sqlGenModeSel');
    $('sqlFiltersBox').appendChild(wrap.firstElementChild);
  }

  if ($('codeFiltersBox') && !$('codeGenModeSel')) {
    const wrap = document.createElement('div');
    wrap.innerHTML = buildSelectHtml('codeGenModeSel');
    $('codeFiltersBox').appendChild(wrap.firstElementChild);
  }

  document.querySelectorAll('[data-genmode-select]').forEach((sel) => {
    if (sel.dataset.bound === '1') return;
    sel.dataset.bound = '1';
    sel.addEventListener('change', (e) => {
      state.genMode = normalizeGenMode(e.target.value);
      saveState();
      syncGenModeControls();
      if (state.activeTab === 'code') {
        if (state.genMode === 'local') pickCodeQuestion('Local');
        else generateCodeQuestionWithAI();
      } else {
        if (state.genMode === 'local') pickSqlQuestion('Local');
        else generateSqlQuestionWithAI();
      }
    });
  });

  syncGenModeControls();
}

/* ---------- SYSTÈME DE COMPTE & CONNEXION ---------- */
function updateAccountButton() {
  const btn = $('accountBtn');
  if (!btn) return;
  if (currentUser && currentUser.username) {
    btn.innerHTML = `👤 <span>${escapeHtml(currentUser.username)}</span>`;
    btn.classList.add('btn-ok');
  } else {
    btn.innerHTML = `👤 <span>Compte</span>`;
    btn.classList.remove('btn-ok');
  }
}

function ensureAccountUi() {
  const topRight = document.querySelector('.top-right');
  if (topRight && !$('accountBtn')) {
    const accBtn = document.createElement('button');
    accBtn.type = 'button';
    accBtn.id = 'accountBtn';
    accBtn.className = 'btn';
    accBtn.setAttribute('aria-label', 'Gérer mon compte');
    accBtn.innerHTML = '👤 <span>Compte</span>';
    const settingsBtn = $('settingsBtn');
    if (settingsBtn && settingsBtn.parentElement === topRight) {
      topRight.insertBefore(accBtn, settingsBtn);
    } else {
      topRight.appendChild(accBtn);
    }
    accBtn.addEventListener('click', openAccountModal);
  }

  if (!$('accountModal')) {
    const backdrop = document.createElement('div');
    backdrop.id = 'accountModal';
    backdrop.className = 'backdrop hidden';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', 'Compte utilisateur IQ Lab');
    backdrop.innerHTML = `
      <div class="modal" style="max-width:460px;">
        <div class="flex-bt" style="margin-bottom:12px;">
          <strong style="font-size:1.05rem;color:var(--sky);">👤 Espace Compte IQ Lab</strong>
          <button type="button" id="closeAccountModalBtn" class="btn" style="padding:4px 9px;">✕</button>
        </div>
        <div id="accountModalBody"></div>
      </div>
    `;
    document.body.appendChild(backdrop);

    $('closeAccountModalBtn')?.addEventListener('click', () => {
      $('accountModal')?.classList.add('hidden');
    });
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) backdrop.classList.add('hidden');
    });
  }

  updateAccountButton();
}

function renderLocalAccountsSummaryHtml() {
  const list = Object.values(loadAccounts());
  if (!list.length) return '';
  return `
    <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--bd);">
      <div class="lbl" style="margin-bottom:6px;">Comptes mémorisés sur ce navigateur (${list.length})</div>
      <div class="row">
        ${list.map((a) => `<span class="chip"><strong>${escapeHtml(a.username)}</strong> · ${a.progress?.xp ?? 0} XP</span>`).join('')}
      </div>
    </div>
  `;
}

function renderAccountModalContent(mode = 'login', feedbackMsg = '', isError = false) {
  const body = $('accountModalBody');
  if (!body) return;

  if (currentUser && currentUser.username) {
    const info = getLevelInfo(state.xp);
    body.innerHTML = `
      <div class="card" style="background:var(--elev);margin-bottom:12px;">
        <div class="flex-bt">
          <div>
            <strong style="font-size:1rem;">${escapeHtml(currentUser.username)}</strong>
            <div style="font-size:.76rem;color:var(--tx2);">${currentUser.token ? 'Synchronisé avec D1 (iqlab_db)' : 'Session locale'}</div>
          </div>
          <span class="pill ai">Connecté</span>
        </div>
        <div class="row" style="margin-top:12px;">
          <span class="chip">Niveau <strong>${info.level}</strong></span>
          <span class="chip"><strong>${state.xp} XP</strong></span>
          <span class="chip">Score <strong>${state.scoreOk}/${state.scoreTotal}</strong></span>
          <span class="chip">Badges <strong>${state.badges.length}/${BADGES.length}</strong></span>
        </div>
      </div>
      ${feedbackMsg ? `<div class="fb ${isError ? 'ko' : 'ok'}" style="margin-bottom:12px;padding:10px;">${escapeHtml(feedbackMsg)}</div>` : ''}
      <div class="flex-bt">
        <button type="button" id="syncAccountNowBtn" class="btn btn-primary">💾 Sauvegarder</button>
        <button type="button" id="logoutAccountBtn" class="btn btn-warn">Se déconnecter</button>
      </div>
      ${renderLocalAccountsSummaryHtml()}
    `;

    $('syncAccountNowBtn')?.addEventListener('click', () => {
      syncAccountProgress();
      renderAccountModalContent('profile', 'Progression sauvegardée.', false);
    });

    $('logoutAccountBtn')?.addEventListener('click', () => {
      currentUser = null;
      saveSession(null);
      updateAccountButton();
      renderAccountModalContent('login', 'Déconnecté.', false);
    });
    return;
  }

  const isRegister = mode === 'register';
  body.innerHTML = `
    <div class="row" style="margin-bottom:12px;">
      <button type="button" id="switchToLoginBtn" class="btn ${!isRegister ? 'btn-primary' : ''}" style="flex:1;">Se connecter</button>
      <button type="button" id="switchToRegisterBtn" class="btn ${isRegister ? 'btn-primary' : ''}" style="flex:1;">Créer un compte</button>
    </div>
    ${feedbackMsg ? `<div class="fb ${isError ? 'ko' : 'ok'}" style="margin-bottom:12px;padding:10px;">${escapeHtml(feedbackMsg)}</div>` : ''}
    <form id="accountAuthForm" style="display:flex;flex-direction:column;gap:10px;">
      <div>
        <label class="lbl" for="accUsernameIn">Nom d'utilisateur</label>
        <input type="text" id="accUsernameIn" required placeholder="Ex: AlexDev" autocomplete="username">
      </div>
      <div>
        <label class="lbl" for="accPassIn">Mot de passe</label>
        <input type="password" id="accPassIn" required placeholder="••••••••" autocomplete="${isRegister ? 'new-password' : 'current-password'}">
      </div>
      <button type="submit" class="btn btn-ok" style="margin-top:4px;">
        ${isRegister ? '✨ Créer mon compte' : '🔐 Se connecter'}
      </button>
    </form>
    ${renderLocalAccountsSummaryHtml()}
  `;

  $('switchToLoginBtn')?.addEventListener('click', () => renderAccountModalContent('login'));
  $('switchToRegisterBtn')?.addEventListener('click', () => renderAccountModalContent('register'));

  $('accountAuthForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = ($('accUsernameIn')?.value || '').trim();
    const password = ($('accPassIn')?.value || '').trim();
    const key = getUserKey(username);

    if (username.length < 2 || password.length < 4) {
      renderAccountModalContent(mode, 'Nom d’utilisateur (2 car. min.) et mot de passe (4 car. min.) requis.', true);
      return;
    }

    const accounts = loadAccounts();

    if (isRegister) {
      try {
        const res = await fetch(`${AI_API_BASE}/api/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password, state: snapshotProgress() })
        });
        if (res.ok) {
          const data = await res.json();
          const finalName = data.user?.username || username;
          currentUser = { username: finalName, token: data.token || null };
          accounts[getUserKey(finalName)] = { username: finalName, password, progress: snapshotProgress() };
          saveAccounts(accounts);
          saveSession(currentUser);
          updateAccountButton();
          renderAccountModalContent('profile', 'Compte créé sur le serveur.', false);
          return;
        }
      } catch {
        // Repli local
      }

      if (accounts[key]) {
        renderAccountModalContent('register', 'Ce nom d’utilisateur est déjà pris.', true);
        return;
      }
      accounts[key] = { username, password, progress: snapshotProgress() };
      saveAccounts(accounts);
      currentUser = { username, token: null };
      saveSession(currentUser);
      updateAccountButton();
      renderAccountModalContent('profile', 'Compte créé en local.', false);
    } else {
      try {
        const res = await fetch(`${AI_API_BASE}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password })
        });
        if (res.ok) {
          const data = await res.json();
          const finalName = data.user?.username || username;
          currentUser = { username: finalName, token: data.token || null };
          if (data.state || data.progress) applyProgressSnapshot(data.state || data.progress);
          saveSession(currentUser);
          saveState();
          updateAccountButton();
          renderAccountModalContent('profile', 'Connexion réussie.', false);
          return;
        }
      } catch {
        // Repli local
      }

      const acc = accounts[key];
      if (!acc || acc.password !== password) {
        renderAccountModalContent('login', 'Nom d’utilisateur ou mot de passe incorrect.', true);
        return;
      }
      currentUser = { username: acc.username, token: null };
      if (acc.progress) applyProgressSnapshot(acc.progress);
      saveSession(currentUser);
      saveState();
      updateAccountButton();
      renderAccountModalContent('profile', `Connecté en tant que ${acc.username}.`, false);
    }
  });
}

function openAccountModal() {
  ensureAccountUi();
  renderAccountModalContent(currentUser ? 'profile' : 'login');
  $('accountModal')?.classList.remove('hidden');
}

/* ---------- BOÎTE À IDÉES (WEBHOOK DISCORD VIA WORKER + ANTI-SPAM) ---------- */
function isLowEffortFeedback(text) {
  const compact = String(text || '').replace(/\s+/g, '');
  if (compact.length < 5) return true;
  if (/(.)\1{4,}/i.test(compact)) return true;
  const counts = new Map();
  for (const ch of compact.toLowerCase()) {
    counts.set(ch, (counts.get(ch) || 0) + 1);
  }
  const maxFreq = Math.max(...counts.values());
  return maxFreq / compact.length > 0.75;
}

function initFeedbackModal() {
  const modal = $('ideaModal');
  const openBtn = $('ideaBtn');
  const closeBtn = $('closeIdeaBtn');
  const cancelBtn = $('cancelIdeaBtn');
  const sendBtn = $('sendIdeaBtn');
  const catSel = $('ideaCategorySel');
  const authorInp = $('ideaAuthorInput');
  const msgInp = $('ideaMessageInput');
  const statusEl = $('ideaStatus');

  if (!modal || !openBtn || !sendBtn || !msgInp) return;

  const defaultBtnText = sendBtn.textContent.trim() || 'Envoyer sur Discord';
  let cooldownTimer = null;
  let lastSubmittedMsg = '';

  const setStatus = (text, color = 'var(--tx2)') => {
    if (!statusEl) return;
    statusEl.textContent = text;
    statusEl.style.color = color;
  };

  const getRemainingCooldownMs = () => {
    try {
      const last = Number(localStorage.getItem(FEEDBACK_COOLDOWN_KEY) || 0);
      return Math.max(0, FEEDBACK_COOLDOWN_MS - (Date.now() - last));
    } catch {
      return 0;
    }
  };

  const refreshCooldownUi = () => {
    const remMs = getRemainingCooldownMs();
    if (remMs > 0) {
      const secs = Math.ceil(remMs / 1000);
      sendBtn.disabled = true;
      sendBtn.textContent = `Patiente ${secs}s...`;
      if (!cooldownTimer) {
        cooldownTimer = setInterval(refreshCooldownUi, 500);
      }
      return true;
    }
    if (cooldownTimer) {
      clearInterval(cooldownTimer);
      cooldownTimer = null;
    }
    sendBtn.disabled = false;
    sendBtn.textContent = defaultBtnText;
    return false;
  };

  const openModal = () => {
    setStatus('');
    if (authorInp && !authorInp.value.trim() && currentUser?.username) {
      authorInp.value = currentUser.username;
    }
    refreshCooldownUi();
    modal.classList.remove('hidden');
    msgInp.focus();
  };

  const closeModal = () => {
    modal.classList.add('hidden');
  };

  openBtn.addEventListener('click', openModal);
  closeBtn?.addEventListener('click', closeModal);
  cancelBtn?.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  sendBtn.addEventListener('click', async () => {
    if (refreshCooldownUi()) {
      setStatus('Patiente quelques secondes avant de renvoyer un message.', 'var(--warn, #fbbf24)');
      return;
    }

    const message = msgInp.value.trim();
    const category = catSel?.value || 'Idée / Suggestion';
    const author = (authorInp?.value || '').trim() || currentUser?.username || 'Anonyme';

    if (message.length < 5) {
      setStatus('Écris au moins 5 caractères avant d’envoyer.', 'var(--err, #f87171)');
      msgInp.focus();
      return;
    }

    if (isLowEffortFeedback(message)) {
      setStatus('Écris un message clair et non répétitif avant d’envoyer.', 'var(--err, #f87171)');
      msgInp.focus();
      return;
    }

    if (lastSubmittedMsg && message.toLowerCase() === lastSubmittedMsg.toLowerCase()) {
      setStatus('Ce message vient déjà d’être envoyé.', 'var(--warn, #fbbf24)');
      return;
    }

    sendBtn.disabled = true;
    setStatus('Envoi en cours vers Discord...');

    try {
      const res = await fetch(`${AI_API_BASE}/api/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category, author, message })
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || `Erreur HTTP ${res.status}`);
      }

      lastSubmittedMsg = message;
      try {
        localStorage.setItem(FEEDBACK_COOLDOWN_KEY, String(Date.now()));
      } catch {
        // Stockage indisponible
      }

      msgInp.value = '';
      setStatus('Merci ! Ton message a bien été publié sur Discord.', 'var(--ok, #4ade80)');
      refreshCooldownUi();
    } catch (err) {
      setStatus(err?.message || 'Impossible d’envoyer le message.', 'var(--err, #f87171)');
      refreshCooldownUi();
    }
  });
}

/* ---------- PERSONNALISATION TYPO & COULEURS ---------- */
function hexToRgb(hex) {
  const clean = String(hex || '').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16)
  };
}

function hslToHex(h, s, l) {
  const hue = ((Number(h) % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, Number(s))) / 100;
  const lig = Math.max(0, Math.min(100, Number(l))) / 100;
  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lig - c / 2;
  let r1 = 0, g1 = 0, b1 = 0;
  if (hue < 60) { r1 = c; g1 = x; }
  else if (hue < 120) { r1 = x; g1 = c; }
  else if (hue < 180) { g1 = c; b1 = x; }
  else if (hue < 240) { g1 = x; b1 = c; }
  else if (hue < 300) { r1 = x; b1 = c; }
  else { r1 = c; b1 = x; }
  const toHex = (n) => Math.round((n + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r1)}${toHex(g1)}${toHex(b1)}`;
}

function syncFontPatternButtons() {
  const activeId = state.ui.fontPattern || 'auto';
  document.querySelectorAll('.font-pattern-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.pattern === activeId);
  });
}

function applyCustomFontColor(hexColor, hueDeg = null) {
  const root = document.documentElement;
  const normalized = (hexColor || '').trim();
  if (!normalized) {
    state.ui.fontColor = '';
    if (hueDeg === null) state.ui.fontHue = null;
    root.style.removeProperty('--font-custom-color');
    root.style.removeProperty('--font-custom-muted');
    root.style.removeProperty('--font-custom-accent');
    if ($('fontColorHex')) $('fontColorHex').value = '';
    if ($('fontColorHue') && hueDeg === null) $('fontColorHue').value = '200';
    applyUiSettings();
    saveState();
    return;
  }

  const rgb = hexToRgb(normalized);
  if (!rgb) return;
  const upperHex = normalized.startsWith('#') ? normalized.toUpperCase() : `#${normalized.toUpperCase()}`;
  state.ui.fontColor = upperHex;
  if (typeof hueDeg === 'number' && !Number.isNaN(hueDeg)) {
    state.ui.fontHue = hueDeg;
  }

  const accentHex = hslToHex(((state.ui.fontHue ?? 200) + 45) % 360, 88, 68);
  root.style.setProperty('--font-custom-color', upperHex);
  root.style.setProperty('--font-custom-muted', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.78)`);
  root.style.setProperty('--font-custom-accent', accentHex);

  if ($('fontColorPicker')) $('fontColorPicker').value = upperHex;
  if ($('fontColorHex')) $('fontColorHex').value = upperHex;
  if ($('fontColorHue') && typeof state.ui.fontHue === 'number') {
    $('fontColorHue').value = String(state.ui.fontHue);
  }

  applyUiSettings();
  saveState();
}

function ensureFontCustomizerControls() {
  const modal = $('settingsModal');
  if (!modal) return;
  const modalCard = modal.querySelector('.modal') || modal.querySelector('.modal-card') || modal.firstElementChild;
  if (!modalCard) return;

  let box = $('fontCustomizerBox');
  if (!box) {
    box = document.createElement('div');
    box.id = 'fontCustomizerBox';
    box.style.cssText = 'margin-top:12px;padding-top:12px;border-top:1px solid var(--bd);display:flex;flex-direction:column;gap:10px;';

    const swatchesHtml = FONT_COLOR_PATTERNS.map((p) => {
      const dots = p.swatches
        .map((c) => `<span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${c};border:1px solid rgba(255,255,255,0.25);"></span>`)
        .join('');
      return `
        <button type="button" class="btn font-pattern-btn" data-pattern="${p.id}" style="justify-content:space-between;font-size:0.78rem;padding:6px 9px;">
          <span>${escapeHtml(p.label)}</span>
          <span style="display:inline-flex;gap:3px;align-items:center;margin-left:6px;">${dots}</span>
        </button>
      `;
    }).join('');

    box.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        <strong style="font-size:0.85rem;color:var(--sky);">🎨 Styles &amp; Paternes de Couleurs de Police</strong>
        <select id="fontStyleSel" class="wamp-in" style="max-width:210px;" aria-label="Style de police">
          ${Object.entries(FONT_STYLES).map(([k, v]) => `<option value="${k}">${escapeHtml(v.label)}</option>`).join('')}
        </select>
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        <label style="display:inline-flex;align-items:center;gap:6px;font-size:0.8rem;cursor:pointer;">
          <input type="checkbox" id="italicTextChk" class="switch-chk">
          <span>Italique</span>
        </label>
        <div style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <input type="color" id="fontColorPicker" value="#38bdf8" aria-label="Couleur personnalisée de la police" style="width:32px;height:28px;padding:0;border:none;background:none;cursor:pointer;">
          <input type="text" id="fontColorHex" class="wamp-in mono" maxlength="7" placeholder="#38BDF8" aria-label="Code hexadécimal couleur police" style="width:86px;">
          <input type="range" id="fontColorHue" min="0" max="359" step="1" value="200" aria-label="Teinte couleur police" style="width:90px;">
          <button type="button" id="resetFontColorBtn" class="btn" style="padding:4px 8px;font-size:0.74rem;">Réinit.</button>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:6px;">
        ${swatchesHtml}
      </div>
    `;

    const footerRow = modalCard.querySelector('.flex-bt:last-child');
    if (footerRow) {
      modalCard.insertBefore(box, footerRow);
    } else {
      modalCard.appendChild(box);
    }

    $('fontStyleSel')?.addEventListener('change', (e) => {
      state.ui.fontStyle = e.target.value;
      applyUiSettings();
      saveState();
    });

    $('italicTextChk')?.addEventListener('change', (e) => {
      state.ui.fontItalic = Boolean(e.target.checked);
      applyUiSettings();
      saveState();
    });

    box.querySelectorAll('.font-pattern-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.ui.fontPattern = btn.dataset.pattern || 'auto';
        state.ui.fontColor = '';
        state.ui.fontHue = null;
        if ($('fontColorHex')) $('fontColorHex').value = '';
        applyUiSettings();
        saveState();
      });
    });

    $('fontColorPicker')?.addEventListener('input', (e) => {
      state.ui.fontPattern = 'custom';
      applyCustomFontColor(e.target.value);
    });

    $('fontColorHex')?.addEventListener('change', (e) => {
      const val = e.target.value.trim();
      if (!val) {
        applyCustomFontColor('');
        return;
      }
      const withHash = val.startsWith('#') ? val : `#${val}`;
      if (hexToRgb(withHash)) {
        state.ui.fontPattern = 'custom';
        applyCustomFontColor(withHash);
      }
    });

    $('fontColorHue')?.addEventListener('input', (e) => {
      const hue = Number(e.target.value);
      const hex = hslToHex(hue, 92, 68);
      state.ui.fontPattern = 'custom';
      applyCustomFontColor(hex, hue);
    });

    $('resetFontColorBtn')?.addEventListener('click', () => {
      state.ui.fontPattern = 'auto';
      applyCustomFontColor('');
    });
  }

  if ($('fontStyleSel')) $('fontStyleSel').value = state.ui.fontStyle || 'sans';
  if ($('italicTextChk')) $('italicTextChk').checked = Boolean(state.ui.fontItalic);
  if ($('fontColorHex')) $('fontColorHex').value = state.ui.fontColor || '';
  if ($('fontColorPicker') && state.ui.fontColor) $('fontColorPicker').value = state.ui.fontColor;
  if ($('fontColorHue') && typeof state.ui.fontHue === 'number') $('fontColorHue').value = String(state.ui.fontHue);
  syncFontPatternButtons();
}

function applyUiSettings() {
  const ui = state.ui;
  const root = document.documentElement;
  root.setAttribute('data-theme', ui.theme || 'nuit-ardoise');
  root.style.setProperty('--ui-scale', String((ui.scale || 100) / 100));
  root.style.setProperty('--font-size', `${ui.fontSize || 15}px`);
  root.style.setProperty('--code-size', `${Math.max(12, (ui.fontSize || 15) - 1)}px`);

  const fStyle = FONT_STYLES[ui.fontStyle] || FONT_STYLES.sans;
  root.style.setProperty('--font-sans', fStyle.sans);
  root.style.setProperty('--font-mono', fStyle.mono);
  root.style.setProperty('--ui-font-weight', fStyle.weight);
  root.style.setProperty('--ui-font-style', ui.fontItalic ? 'italic' : fStyle.style);
  root.style.setProperty('--ui-letter-spacing', fStyle.letterSpacing);
  root.style.setProperty('--ui-line-height', fStyle.lineHeight);
  root.classList.toggle('ui-italic-text', Boolean(ui.fontItalic));

  const patternObj = FONT_COLOR_PATTERNS.find((p) => p.id === (ui.fontPattern || 'auto')) || FONT_COLOR_PATTERNS[0];
  patternObj.apply(root);

  if (ui.fontColor && hexToRgb(ui.fontColor)) {
    const rgb = hexToRgb(ui.fontColor);
    root.style.setProperty('--tx', ui.fontColor);
    root.style.setProperty('--tx2', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.78)`);
  }

  if ($('themeSel')) $('themeSel').value = ui.theme || 'nuit-ardoise';
  if ($('scaleRange')) $('scaleRange').value = String(ui.scale || 100);
  if ($('scaleVal')) $('scaleVal').textContent = `${ui.scale || 100}%`;
  if ($('fontRange')) $('fontRange').value = String(ui.fontSize || 15);
  if ($('fontVal')) $('fontVal').textContent = `${ui.fontSize || 15}px`;
  if ($('examChk')) $('examChk').checked = Boolean(ui.examMode);

  ensureFontCustomizerControls();
  syncTimerVisibility();
}

function updateHeaderStats() {
  const info = getLevelInfo(state.xp);
  if ($('lvlDisp')) $('lvlDisp').textContent = String(info.level);
  if ($('xpDisp')) $('xpDisp').textContent = `${state.xp} XP`;
  if ($('scoreDisp')) $('scoreDisp').textContent = `${state.scoreOk} / ${state.scoreTotal}`;
  if ($('streakDisp')) $('streakDisp').textContent = `${state.streak} 🔥`;
}

function awardPoints(pts, isCorrect) {
  state.scoreTotal += 1;
  if (isCorrect) {
    state.scoreOk += 1;
    state.streak += 1;
    state.xp += pts;
  } else {
    state.streak = 0;
  }
  updateHeaderStats();
  saveState();
}

function syncTimerVisibility() {
  const pill = $('timerPill');
  if (!pill) return;
  if (state.ui.examMode && state.activeTab === 'sql') {
    pill.classList.remove('hidden');
    startQuestionTimer();
  } else {
    pill.classList.add('hidden');
    stopQuestionTimer();
  }
}

function startQuestionTimer() {
  stopQuestionTimer();
  timerLeft = 90;
  renderTimer();
  timerInterval = setInterval(() => {
    timerLeft -= 1;
    renderTimer();
    if (timerLeft <= 0) {
      stopQuestionTimer();
      const fb = $('fbBox');
      if (fb) {
        fb.className = 'fb ko';
        fb.classList.remove('hidden');
        fb.innerHTML = `<strong>⏱️ Temps écoulé !</strong> Clique sur <em>Régénérer une question</em> pour continuer.`;
      }
    }
  }, 1000);
}

function stopQuestionTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function renderTimer() {
  const pill = $('timerPill');
  if (!pill) return;
  const mins = String(Math.floor(timerLeft / 60)).padStart(2, '0');
  const secs = String(timerLeft % 60).padStart(2, '0');
  pill.textContent = `⏱️ ${mins}:${secs}`;
}

function applySidebarState() {
  const sb = $('leftSidebar');
  const btn = $('sbToggleBtn');
  if (!sb || !btn) return;
  sb.classList.toggle('collapsed', Boolean(state.sidebarCollapsed));
  btn.textContent = state.sidebarCollapsed ? '»' : '«';
  btn.setAttribute('aria-expanded', String(!state.sidebarCollapsed));
}

function setActiveTab(tabName) {
  state.activeTab = tabName;
  saveState();

  const views = {
    sql: $('sqlView'),
    ddl: $('ddlView'),
    model: $('modelView'),
    course: $('courseView'),
    code: $('codeView'),
    wamp: $('wampView')
  };
  Object.entries(views).forEach(([key, el]) => {
    if (el) el.classList.toggle('hidden', key !== tabName);
  });

  const filterBoxes = {
    sql: $('sqlFiltersBox'),
    ddl: $('ddlFiltersBox'),
    model: $('modelFiltersBox'),
    course: $('courseFiltersBox'),
    code: $('codeFiltersBox'),
    wamp: $('wampFiltersBox')
  };
  Object.entries(filterBoxes).forEach(([key, el]) => {
    if (el) el.classList.toggle('hidden', key !== tabName);
  });

  $('tabSqlBtn')?.classList.toggle('active', tabName === 'sql');
  $('tabDdlBtn')?.classList.toggle('active', tabName === 'ddl');
  $('tabModelBtn')?.classList.toggle('active', tabName === 'model');
  $('tabCourseBtn')?.classList.toggle('active', tabName === 'course');
  $('tabWampBtn')?.classList.toggle('active', tabName === 'wamp');

  document.querySelectorAll('#allDomainsNav .domain-btn[data-cdom]').forEach((btn) => {
    btn.classList.toggle('active', tabName === 'code' && btn.dataset.cdom === state.activeCodeDomain);
  });

  $('miniCourseBtn')?.classList.toggle('active', tabName === 'course');
  $('miniSqlBtn')?.classList.toggle('active', tabName === 'sql');
  $('miniCodeBtn')?.classList.toggle('active', tabName === 'code');
  $('miniDdlBtn')?.classList.toggle('active', tabName === 'ddl');
  $('miniModelBtn')?.classList.toggle('active', tabName === 'model');
  $('miniWampBtn')?.classList.toggle('active', tabName === 'wamp');

  if (tabName === 'sql') {
    if (!currentQ || !isSqlCompatibleWithActiveKit(currentQ.solution)) {
      pickSqlQuestion('Local');
    }
    renderSchema();
  } else if (tabName === 'ddl') {
    if (!currentDdl) pickDdlQuestion();
    renderDdlLiveTable();
  } else if (tabName === 'model') {
    renderModelView();
  } else if (tabName === 'course') {
    renderCourseView();
  } else if (tabName === 'code') {
    if (!currentCodeQ) pickCodeQuestion('Local');
    renderCodeReference();
  } else if (tabName === 'wamp') {
    renderWampView();
  }

  syncGenModeControls();
  syncSchemaKitControls();
  syncTimerVisibility();
}

function renderSchema() {
  const body = $('schemaBody');
  if (!body) return;
  const restoreBtn = $('restoreDbBtn');
  if (restoreBtn) {
    restoreBtn.classList.toggle('hidden', !customDbActive);
  }
  if (state.schemaCollapsed) {
    body.innerHTML = `<p style="font-size:.8rem;color:var(--tx2);">Schéma replié. Clique sur <strong>Déplier</strong> pour afficher les tables.</p>`;
    return;
  }

  const sch = rowsToSchema(dbRows);
  body.innerHTML = Object.entries(sch.tables).map(([tName, tbl], idx) => {
    const cls = idx % 3 === 1 ? 'c-mes' : idx % 3 === 2 ? 'c-mnd' : '';
    const isTblCollapsed = Boolean(state.collapsedTables && state.collapsedTables[tName]);
    const colsDesc = (tbl.cols || []).map((c) => `${c} (${tbl.types[c]})`).join(', ');
    const pkHtml = tbl.pk ? `<span class="key-tag">PK: ${escapeHtml(tbl.pk)}</span>` : '';
    const fkHtml = Object.keys(tbl.fk || {}).map((k) => `<span class="key-tag fk">FK: ${escapeHtml(k)}</span>`).join(' ');
    const headers = (tbl.cols || []).map((c) => `<th>${escapeHtml(c)}</th>`).join('');
    const rowsHtml = (tbl.rows || []).map((r) => {
      const tds = (tbl.cols || []).map((c) => {
        const val = r[c];
        if (val === null || val === undefined) return `<td style="color:var(--tx2);">NULL</td>`;
        if (typeof val === 'number') return `<td class="mono" style="color:var(--warn);">${val}</td>`;
        return `<td class="mono" style="color:var(--ok);">'${escapeHtml(val)}'</td>`;
      }).join('');
      return `<tr>${tds}</tr>`;
    }).join('');

    return `
      <div class="tbl-card ${cls}">
        <div class="flex-bt tbl-card-head" data-toggle-tbl="${escapeHtml(tName)}">
          <div class="row">
            <strong>${escapeHtml(tName)}</strong>
            <span class="pill">${(tbl.rows || []).length} lig.</span>
          </div>
          <div class="row">${pkHtml} ${fkHtml} <span style="font-size:.72rem;color:var(--tx2);">${isTblCollapsed ? '▸' : '▾'}</span></div>
        </div>
        ${isTblCollapsed ? '' : `
          <div class="meta mono">${escapeHtml(colsDesc)}</div>
          <div class="tbl-wrap">
            <table>
              <thead><tr>${headers}</tr></thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        `}
      </div>
    `;
  }).join('');

  body.querySelectorAll('[data-toggle-tbl]').forEach((head) => {
    head.addEventListener('click', () => {
      const name = head.dataset.toggleTbl;
      state.collapsedTables[name] = !state.collapsedTables[name];
      saveState();
      renderSchema();
    });
  });
}

function insertAtCursor(textarea, snippet) {
  if (!textarea) return;
  const start = textarea.selectionStart ?? textarea.value.length;
  const end = textarea.selectionEnd ?? textarea.value.length;
  const before = textarea.value.slice(0, start);
  const after = textarea.value.slice(end);
  const needsSpaceBefore = before.length > 0 && !/\s$/.test(before);
  const inserted = `${needsSpaceBefore ? ' ' : ''}${snippet} `;
  const maxLen = textarea.id === 'codeEditor' ? MAX_CODE_LEN : MAX_SQL_LEN;
  textarea.value = `${before}${inserted}${after}`.slice(0, maxLen);
  textarea.focus();
  const pos = Math.min(textarea.value.length, start + inserted.length);
  textarea.setSelectionRange(pos, pos);
}

function renderKeywordBar(containerId, list, targetId) {
  const bar = $(containerId);
  if (!bar) return;
  bar.innerHTML = list.map((kw) => `<button type="button" class="kw" data-kw="${escapeHtml(kw)}">${escapeHtml(kw)}</button>`).join('');
  bar.querySelectorAll('.kw').forEach((btn) => {
    btn.addEventListener('click', () => insertAtCursor($(targetId), btn.dataset.kw));
  });
}

/* ---------- GÉNÉRATION HYBRIDE / GEMINI / LOCAL ADAPTÉE AU KIT ---------- */
function getFilteredSqlTemplates({ strictFilters = true } = {}) {
  const kitPool = getAllSqlTemplates().filter((q) => isSqlCompatibleWithActiveKit(q.solution));
  const basePool = kitPool.length ? kitPool : getAllSqlTemplates();
  if (!strictFilters) return basePool;

  const exact = basePool.filter((q) => {
    const diffOk = state.diff === 'Toutes' || q.diff === state.diff;
    const conceptOk = state.concept === 'Toutes' || q.concept === state.concept;
    return diffOk && conceptOk;
  });
  if (exact.length) return exact;

  const sameConcept = basePool.filter(
    (q) => state.concept === 'Toutes' || q.concept === state.concept
  );
  return sameConcept.length ? sameConcept : basePool;
}

function displaySqlQuestion(qObj, providerLabel = null) {
  currentQ = qObj;
  if ($('bConcept')) $('bConcept').textContent = qObj.concept || 'SELECT';
  if ($('bDiff')) $('bDiff').textContent = qObj.diff || 'Débutant';
  if ($('bEngine')) {
    $('bEngine').textContent = providerLabel || getDefaultEngineLabel();
  }
  if ($('promptBox')) $('promptBox').textContent = qObj.prompt;
  if ($('hintBox')) {
    $('hintBox').textContent = qObj.hint || 'Vérifie les colonnes et conditions demandées.';
    $('hintBox').classList.add('hidden');
  }
  const solved = state.solvedIds.includes(qObj.id);
  setStatusBadge($('statusLbl'), solved, 'À résoudre', '✅ Déjà résolu');
  if ($('fbBox')) {
    $('fbBox').className = 'hidden';
    $('fbBox').innerHTML = '';
  }
  if (state.ui.examMode && state.activeTab === 'sql') {
    startQuestionTimer();
  }
}

async function generateSqlQuestionWithAI() {
  if (isGeneratingAi) return;
  const mode = normalizeGenMode(state.genMode);
  if (mode === 'local' || !aiAvailable) {
    pickSqlQuestion('Local');
    return;
  }

  const regenBtn = $('regenBtn');
  isGeneratingAi = true;
  if (regenBtn) {
    regenBtn.disabled = true;
    regenBtn.innerHTML = '<span class="spin" style="display:inline-block;">↻</span> Génération IA...';
  }

  const activeTableNames = Object.keys(dbRows || {});
  const activeSchemas = Object.fromEntries(
    activeTableNames.map((t) => {
      const sample = (dbRows[t] && dbRows[t][0]) || {};
      return [t, Object.keys(sample)];
    })
  );

  try {
    const resp = await fetch(`${AI_API_BASE}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'sql',
        diff: state.diff,
        concept: state.concept,
        schemaKit: state.schemaKit,
        tables: activeTableNames,
        schemas: activeSchemas,
        mode
      })
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data.error || `HTTP ${resp.status}`);
    }
    const item = data.exercise || data.question || data;
    const solSql = String(item?.solution || '').trim();
    const validForKit =
      Boolean(item?.prompt) &&
      Boolean(solSql) &&
      isSqlCompatibleWithActiveKit(solSql) &&
      Boolean(evalSelect(solSql, dbRows));

    if (!validForKit) {
      throw new Error('Requête IA incompatible avec le kit actif');
    }

    const providerTag = data.provider === 'gemini'
      ? '✨ Gemini'
      : data.provider === 'cloudflare'
        ? '☁️ Workers AI'
        : '✨ IA Hybride';

    displaySqlQuestion({
      id: item.id || `ai-sql-${Date.now()}`,
      concept: item.concept || (state.concept !== 'Toutes' ? state.concept : 'SELECT'),
      diff: item.diff || (state.diff !== 'Toutes' ? state.diff : 'Intermédiaire'),
      prompt: item.prompt,
      hint: item.hint || 'Observe bien les colonnes du schéma à droite.',
      solution: solSql,
      explanation: item.explanation || `Question générée (${providerTag}) pour le kit ${state.schemaKit}.`,
      xp: Number(item.xp || 30)
    }, providerTag);
  } catch (err) {
    pickSqlQuestion('Local (repli)');
    showAlert(
      mode === 'gemini'
        ? `Gemini indisponible ou hors-kit (${err?.message || 'erreur'}) — repli sur le catalogue du kit actif.`
        : `Service IA indisponible ou hors-kit (${err?.message || 'erreur'}) — repli sur le catalogue du kit actif.`
    );
  } finally {
    isGeneratingAi = false;
    if (regenBtn) {
      regenBtn.disabled = false;
      regenBtn.innerHTML = '🔄 Régénérer une question';
    }
  }
}

function pickSqlQuestion(label = 'Local') {
  const pool = getFilteredSqlTemplates({ strictFilters: true });
  const candidates = pool.filter((item) => !currentQ || item.id !== currentQ.id);
  const list = candidates.length ? candidates : pool;
  const picked = list[Math.floor(Math.random() * list.length)];
  displaySqlQuestion(picked, label);
}

function renderSelectResultHtml(res) {
  if (!res) return '';
  if (res.kind === 'scalar') {
    return `<div class="res-box"><div class="res-head"><span>${escapeHtml(res.label)}</span></div><span class="scalar-pill">${escapeHtml(res.value)}</span></div>`;
  }
  const cols = res.cols || [];
  const rows = res.rows || [];
  return `
    <div class="res-box">
      <div class="res-head"><span>Résultat (${rows.length} ligne(s))</span></div>
      <div class="tbl-wrap">
        <table>
          <thead><tr>${cols.map((c) => `<th>${escapeHtml(c)}</th>`).join('')}</tr></thead>
          <tbody>
            ${rows.map((r) => `<tr>${cols.map((c) => `<td class="mono">${escapeHtml(r[c] ?? 'NULL')}</td>`).join('')}</tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function handleValidateSql() {
  if (!currentQ) return;
  const editor = $('editor');
  const fb = $('fbBox');
  if (!editor || !fb) return;

  const userSql = editor.value.trim();
  if (!userSql) {
    fb.className = 'fb ko';
    fb.classList.remove('hidden');
    fb.innerHTML = `<strong>⚠️ Écris une requête SQL avant de valider.</strong>`;
    return;
  }

  const execRes = evalSelect(userSql, dbRows);
  const isMatch = sameSelectResult(userSql, currentQ.solution, dbRows);
  const firstTime = !state.solvedIds.includes(currentQ.id);
  const bonus = state.ui.examMode && timerLeft > 0 ? 10 : 0;
  const gained = isMatch ? (firstTime ? (currentQ.xp || 25) + bonus : 5) : 0;

  if (isMatch && firstTime) {
    state.solvedIds.push(currentQ.id);
    setStatusBadge($('statusLbl'), true, 'À résoudre', '✅ Déjà résolu');
  }
  awardPoints(gained, isMatch);

  fb.className = `fb ${isMatch ? 'ok' : 'ko'}`;
  fb.classList.remove('hidden');
  fb.innerHTML = `
    <div class="flex-bt">
      <strong>${isMatch ? '✅ Requête validée !' : '❌ Résultat différent de l’attendu'}</strong>
      ${isMatch ? `<span class="pill ai">+${gained} XP</span>` : ''}
    </div>
    <p class="res-note">${escapeHtml(currentQ.explanation || '')}</p>
    ${execRes ? renderSelectResultHtml(execRes) : `<p class="res-note">Vérifie la syntaxe SQL de ta requête.</p>`}
  `;
}

function handleShowSqlSolution() {
  if (!currentQ || !$('fbBox')) return;
  $('fbBox').className = 'fb info';
  $('fbBox').classList.remove('hidden');
  $('fbBox').innerHTML = `
    <strong>💡 Solution de référence</strong>
    <pre class="sol-pre">${highlightSqlTokens(currentQ.solution || '')}</pre>
    <p class="res-note">${escapeHtml(currentQ.explanation || '')}</p>
  `;
}

function isDdlCompatibleWithActiveKit(ex) {
  if (!ex || /^\s*CREATE\s+TABLE\b/i.test(String(ex.solution || ''))) return true;
  return isSqlCompatibleWithActiveKit(ex.solution);
}

function getFilteredDdlExercises() {
  const kitPool = DDL_EXERCISES.filter(isDdlCompatibleWithActiveKit);
  const basePool = kitPool.length ? kitPool : DDL_EXERCISES;
  if (state.ddlCat === 'Toutes') return basePool;
  const byCat = basePool.filter((ex) => ex.cat === state.ddlCat);
  return byCat.length ? byCat : basePool;
}

function pickDdlQuestion() {
  const pool = getFilteredDdlExercises();
  const candidates = pool.filter((ex) => !currentDdl || ex.id !== currentDdl.id);
  const list = candidates.length ? candidates : pool;
  currentDdl = list[Math.floor(Math.random() * list.length)];

  if ($('ddlCatPill')) $('ddlCatPill').textContent = currentDdl.cat;
  if ($('ddlDiffPill')) $('ddlDiffPill').textContent = currentDdl.diff;
  if ($('ddlPrompt')) $('ddlPrompt').textContent = currentDdl.prompt;
  if ($('ddlHintBox')) {
    $('ddlHintBox').textContent = currentDdl.hint;
    $('ddlHintBox').classList.add('hidden');
  }
  const done = state.solvedDdlIds.includes(currentDdl.id);
  setStatusBadge($('ddlStatusLbl'), done, 'À exécuter', '✅ Déjà validé');
  if ($('ddlFbBox')) {
    $('ddlFbBox').className = 'hidden';
    $('ddlFbBox').innerHTML = '';
  }
  renderDdlLiveTable(null);
}

function renderDdlLiveTable(dmlRes = null) {
  if ($('ddlStateTag')) {
    $('ddlStateTag').textContent = dmlRes ? 'Après simulation' : 'État courant';
    $('ddlStateTag').className = dmlRes ? 'pill ai' : 'pill';
  }
  if ($('ddlTableDesc')) {
    $('ddlTableDesc').textContent = dmlRes
      ? dmlRes.summary
      : `Tables actives (${Object.keys(dbRows).length}) : ${Object.keys(dbRows).join(', ')}.`;
  }
  const wrap = $('ddlLiveTableWrap');
  if (!wrap) return;
  const targetTable = currentDdl ? extractReferencedTables(currentDdl.solution)[0] : null;
  const rows = dmlRes?.rows || (targetTable && dbRows[targetTable]) || dbRows.achat || Object.values(dbRows)[0] || [];
  const cols = rows.length ? Object.keys(rows[0]) : ['id', 'client', 'tarif', 'date'];
  wrap.innerHTML = `
    <table>
      <thead><tr>${cols.map((c) => `<th>${escapeHtml(c)}</th>`).join('')}</tr></thead>
      <tbody>
        ${rows.map((r) => `<tr>${cols.map((c) => `<td class="mono">${escapeHtml(r[c] ?? 'NULL')}</td>`).join('')}</tr>`).join('')}
      </tbody>
    </table>
  `;
}

function handleValidateDdl() {
  if (!currentDdl || !$('ddlEditor') || !$('ddlFbBox')) return;
  const raw = $('ddlEditor').value.trim();
  if (!raw) {
    $('ddlFbBox').className = 'fb ko';
    $('ddlFbBox').classList.remove('hidden');
    $('ddlFbBox').innerHTML = `<strong>⚠️ Saisis une instruction SQL avant de valider.</strong>`;
    return;
  }

  let ok = false;
  let dmlRes = null;
  if (/^\s*CREATE\s+TABLE\b/i.test(raw)) {
    ok = /CREATE\s+TABLE\s+Projet/i.test(raw) && /PRIMARY\s+KEY/i.test(raw);
  } else {
    dmlRes = evalDML(raw, dbRows);
    ok = Boolean(dmlRes) && sameDmlResult(raw, currentDdl.solution, dbRows);
  }

  const first = !state.solvedDdlIds.includes(currentDdl.id);
  const pts = ok ? (first ? (currentDdl.xp || 30) : 5) : 0;

  if (ok && first) {
    state.solvedDdlIds.push(currentDdl.id);
    setStatusBadge($('ddlStatusLbl'), true, 'À exécuter', '✅ Déjà validé');
  }
  awardPoints(pts, ok);
  renderDdlLiveTable(dmlRes);

  $('ddlFbBox').className = `fb ${ok ? 'ok' : 'ko'}`;
  $('ddlFbBox').classList.remove('hidden');
  $('ddlFbBox').innerHTML = `
    <div class="flex-bt">
      <strong>${ok ? '✅ Instruction validée !' : '❌ Résultat ou syntaxe non conforme'}</strong>
      ${ok ? `<span class="pill ai">+${pts} XP</span>` : ''}
    </div>
    <p class="res-note">${escapeHtml(currentDdl.explanation || '')}</p>
  `;
}

function populateScenarioSelect() {
  const sel = $('scenarioSel');
  if (!sel) return;
  sel.innerHTML = MODEL_SCENARIOS.map((sc) => `<option value="${escapeHtml(sc.id)}">${escapeHtml(sc.title)}</option>`).join('');
  sel.value = state.scenarioId;
}

function getActiveScenario() {
  return MODEL_SCENARIOS.find((s) => s.id === state.scenarioId) || MODEL_SCENARIOS[0];
}

function renderBadges() {
  const list = $('badgeList');
  const count = $('badgeCount');
  if (!list) return;
  const unlocked = state.badges || [];
  if (count) count.textContent = `${unlocked.length} / ${BADGES.length}`;
  list.innerHTML = BADGES.map((b) => {
    const isOk = unlocked.includes(b.id);
    return `<span class="bdg ${isOk ? 'unlocked' : ''}" title="${escapeHtml(b.desc)}">${isOk ? '🏅' : '🔒'} ${escapeHtml(b.name)}</span>`;
  }).join('');
}

function renderMcdSvg(sc) {
  const box = $('mcdSvgBox');
  if (!box) return;
  const e1 = sc.mcd.entities[0];
  const e2 = sc.mcd.entities[1];
  const rel = sc.mcd.relation;
  box.innerHTML = `
    <svg viewBox="0 0 560 175" role="img" aria-label="Diagramme MCD">
      <rect x="18" y="24" width="165" height="125" rx="8" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/>
      <line x1="18" y1="54" x2="183" y2="54" stroke="#38bdf8" stroke-width="1.5"/>
      <text x="100" y="43" text-anchor="middle" fill="#38bdf8" font-size="13" font-weight="bold">${escapeHtml(e1.name)}</text>
      ${e1.attrs.map((a, idx) => `<text x="28" y="${74 + idx * 20}" fill="${idx === 0 ? '#fbbf24' : '#e2e8f0'}" font-size="11">${escapeHtml(a)}</text>`).join('')}

      <line x1="183" y1="86" x2="235" y2="86" stroke="#94a3b8" stroke-width="2"/>
      <text x="208" y="76" text-anchor="middle" fill="#cbd5e1" font-size="11">${escapeHtml(rel.card1)}</text>

      <polygon points="280,46 335,86 280,126 225,86" fill="#1e1b4b" stroke="#818cf8" stroke-width="2"/>
      <text x="280" y="90" text-anchor="middle" fill="#c7d2fe" font-size="12" font-weight="bold">${escapeHtml(rel.name)}</text>

      <line x1="335" y1="86" x2="385" y2="86" stroke="#94a3b8" stroke-width="2"/>
      <text x="360" y="76" text-anchor="middle" fill="#cbd5e1" font-size="11">${escapeHtml(rel.card2)}</text>

      <rect x="385" y="24" width="157" height="125" rx="8" fill="#0f172a" stroke="#4ade80" stroke-width="2"/>
      <line x1="385" y1="54" x2="542" y2="54" stroke="#4ade80" stroke-width="1.5"/>
      <text x="463" y="43" text-anchor="middle" fill="#4ade80" font-size="13" font-weight="bold">${escapeHtml(e2.name)}</text>
      ${e2.attrs.map((a, idx) => `<text x="395" y="${74 + idx * 20}" fill="${idx === 0 ? '#fbbf24' : '#e2e8f0'}" font-size="11">${escapeHtml(a)}</text>`).join('')}
    </svg>
  `;
}

function renderModelView() {
  const sc = getActiveScenario();
  if ($('mThemeTag')) $('mThemeTag').textContent = sc.theme;
  if ($('mBrief')) $('mBrief').textContent = sc.brief;
  renderMcdSvg(sc);
  renderBadges();

  const step = state.modelStep || 1;
  [$('st1'), $('st2'), $('st3')].forEach((el, idx) => {
    if (!el) return;
    const sNum = idx + 1;
    el.classList.toggle('active', sNum === step);
    el.classList.toggle('done', sNum < step);
  });

  const container = $('mStepContainer');
  if (!container) return;

  if (step === 1) {
    container.innerHTML = `
      ${sc.step1Questions.map((q, i) => {
        const picked = state.mStep1Answers[i];
        return `
          <div class="card-q">
            <strong>${i + 1}. ${escapeHtml(q.q)}</strong>
            <div class="opt-row">
              ${q.options.map((opt, oIdx) => `
                <button type="button" class="opt-btn ${picked === oIdx ? 'sel' : ''}" data-qidx="${i}" data-oidx="${oIdx}">${escapeHtml(opt)}</button>
              `).join('')}
            </div>
          </div>
        `;
      }).join('')}
      <button type="button" id="checkStep1Btn" class="btn btn-primary">Valider l'étape 1 →</button>
    `;

    container.querySelectorAll('.opt-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.mStep1Answers[Number(btn.dataset.qidx)] = Number(btn.dataset.oidx);
        saveState();
        renderModelView();
      });
    });

    $('checkStep1Btn')?.addEventListener('click', () => {
      const allGood = sc.step1Questions.every((q, i) => state.mStep1Answers[i] === q.answer);
      const fb = $('mFbBox');
      if (!allGood) {
        if (fb) {
          fb.className = 'fb ko';
          fb.classList.remove('hidden');
          fb.innerHTML = `<strong>❌ Vérifie les cardinalités et clés étrangères.</strong>`;
        }
        awardPoints(0, false);
        return;
      }
      if (!state.badges.includes('mcd_pro')) state.badges.push('mcd_pro');
      awardPoints(25, true);
      state.modelStep = 2;
      saveState();
      renderModelView();
    });
  } else if (step === 2) {
    container.innerHTML = `
      <div class="card-q">
        <p style="font-size:.84rem;color:var(--tx2);margin-bottom:8px;">Rédige le MLD relationnel attendu :</p>
        <div class="mld-line">${escapeHtml(sc.mldHint)}</div>
        <textarea id="mldInput" style="min-height:110px;" placeholder="Écris les relations du MLD...">${escapeHtml(state.mStep2Text || '')}</textarea>
      </div>
      <div class="row">
        <button type="button" id="backStep1Btn" class="btn">← Étape 1</button>
        <button type="button" id="checkStep2Btn" class="btn btn-primary">Valider le MLD →</button>
      </div>
    `;
    $('backStep1Btn')?.addEventListener('click', () => {
      state.modelStep = 1;
      saveState();
      renderModelView();
    });
    $('checkStep2Btn')?.addEventListener('click', () => {
      const txt = ($('mldInput')?.value || '').trim();
      state.mStep2Text = txt;
      const ok = txt.length >= 12;
      awardPoints(ok ? 25 : 0, ok);
      if (ok) {
        if (!state.badges.includes('mld_architect')) state.badges.push('mld_architect');
        state.modelStep = 3;
      }
      saveState();
      renderModelView();
    });
  } else {
    container.innerHTML = `
      <div class="card-q">
        <p style="font-size:.84rem;color:var(--tx2);margin-bottom:8px;">Écris les instructions <span class="mono">CREATE TABLE</span> correspondant au MLD :</p>
        <textarea id="mSqlInput" style="min-height:140px;" placeholder="CREATE TABLE ...">${escapeHtml(state.mStep3Text || sc.sqlStarter || '')}</textarea>
      </div>
      <div class="row">
        <button type="button" id="backStep2Btn" class="btn">← Étape 2</button>
        <button type="button" id="checkStep3Btn" class="btn btn-ok">Terminer le scénario ✅</button>
      </div>
    `;
    $('backStep2Btn')?.addEventListener('click', () => {
      state.modelStep = 2;
      saveState();
      renderModelView();
    });
    $('checkStep3Btn')?.addEventListener('click', () => {
      const sqlTxt = ($('mSqlInput')?.value || '').trim();
      state.mStep3Text = sqlTxt;
      const ok = /CREATE\s+TABLE/i.test(sqlTxt);
      awardPoints(ok ? 35 : 0, ok);
      if (ok && !state.badges.includes('ddl_builder')) state.badges.push('ddl_builder');
      saveState();
      const fb = $('mFbBox');
      if (fb) {
        fb.className = `fb ${ok ? 'ok' : 'ko'}`;
        fb.classList.remove('hidden');
        fb.innerHTML = ok
          ? `<strong>🏆 Scénario complété !</strong> Tu peux passer au scénario suivant dans la barre latérale.`
          : `<strong>❌ Ajoute au moins une instruction CREATE TABLE valide.</strong>`;
      }
      renderBadges();
    });
  }
}

function renderCourseView() {
  const box = $('courseCardsBox');
  if (!box) return;
  const lvl = state.courseLevel || 'Débutant';
  const dom = state.courseDomain || 'ALL';

  if ($('courseLvlSel')) $('courseLvlSel').value = lvl;
  if ($('courseDomainSel')) $('courseDomainSel').value = dom;
  if ($('courseTopDomSel')) $('courseTopDomSel').value = dom;

  document.querySelectorAll('.lvl-btn[data-clvl]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.clvl === lvl);
  });

  const filtered = COURSE_LESSONS.filter((l) => {
    const domOk = dom === 'ALL' || l.domain === dom;
    const lvlOk = !l.level || l.level === lvl;
    return domOk && lvlOk;
  });

  const items = filtered.length ? filtered : COURSE_LESSONS.filter((l) => dom === 'ALL' || l.domain === dom);

  box.innerHTML = `
    <div class="course-grid">
      ${items.map((les) => `
        <article class="lesson-card">
          <div class="flex-bt">
            <span class="pill">${escapeHtml(les.domainLabel || les.domain)}</span>
            <span class="pill ai">${escapeHtml(les.level || lvl)}</span>
          </div>
          <strong style="font-size:1rem;">${escapeHtml(les.title)}</strong>
          <p style="font-size:.84rem;color:var(--tx2);margin:0;">${escapeHtml(les.summary || '')}</p>
          ${(les.points || []).map((pt) => `<div class="lesson-point">${escapeHtml(pt)}</div>`).join('')}
          ${les.codeExample ? `<pre class="sol-pre"><code>${escapeHtml(les.codeExample)}</code></pre>` : ''}
        </article>
      `).join('')}
    </div>
  `;
}

function getFilteredCodeTemplates() {
  return CODE_TEMPLATES.filter((t) => {
    const domOk = t.domain === state.activeCodeDomain;
    const diffOk = state.codeDiff === 'Toutes' || t.diff === state.codeDiff;
    return domOk && diffOk;
  });
}

function displayCodeQuestion(qObj, providerLabel = null) {
  currentCodeQ = qObj;
  const domMeta = CODE_DOMAINS[state.activeCodeDomain] || { label: state.activeCodeDomain };
  if ($('cDomPill')) $('cDomPill').textContent = domMeta.label;
  if ($('cDiffPill')) $('cDiffPill').textContent = qObj.diff || 'Débutant';
  if ($('cEnginePill')) {
    $('cEnginePill').textContent = providerLabel || getDefaultEngineLabel();
  }
  if ($('codePromptBox')) $('codePromptBox').textContent = qObj.prompt;
  if ($('codeHintBox')) {
    $('codeHintBox').textContent = qObj.hint || 'Appuie-toi sur le mémo de droite.';
    $('codeHintBox').classList.add('hidden');
  }
  const done = state.solvedCodeIds.includes(qObj.id);
  setStatusBadge($('codeStatusLbl'), done, 'À résoudre', '✅ Déjà validé');
  if ($('codeFbBox')) {
    $('codeFbBox').className = 'hidden';
    $('codeFbBox').innerHTML = '';
  }

  renderKeywordBar('codeKwBar', CODE_KEYWORDS_BY_DOMAIN[state.activeCodeDomain] || ['function', 'return'], 'codeEditor');
  renderCodeReference();
}

async function generateCodeQuestionWithAI() {
  if (isGeneratingAi) return;
  const mode = normalizeGenMode(state.genMode);
  if (mode === 'local' || !aiAvailable) {
    pickCodeQuestion('Local');
    return;
  }

  const regenBtn = $('regenCodeBtn');
  isGeneratingAi = true;
  if (regenBtn) {
    regenBtn.disabled = true;
    regenBtn.innerHTML = '<span class="spin" style="display:inline-block;">↻</span> Génération IA...';
  }

  try {
    const resp = await fetch(`${AI_API_BASE}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'code',
        domain: state.activeCodeDomain,
        diff: state.codeDiff,
        mode
      })
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data.error || `HTTP ${resp.status}`);
    }
    const item = data.exercise || data.question || data;
    if (!item || !item.prompt || !item.solution) {
      throw new Error('Réponse IA incomplète');
    }
    const providerTag = data.provider === 'gemini'
      ? '✨ Gemini'
      : data.provider === 'cloudflare'
        ? '☁️ Workers AI'
        : '✨ IA Hybride';

    displayCodeQuestion({
      id: item.id || `ai-code-${Date.now()}`,
      domain: state.activeCodeDomain,
      diff: item.diff || (state.codeDiff !== 'Toutes' ? state.codeDiff : 'Intermédiaire'),
      prompt: item.prompt,
      hint: item.hint || 'Consulte le mémo à droite pour la syntaxe.',
      requiredTokens: Array.isArray(item.requiredTokens) ? item.requiredTokens : [],
      solution: item.solution,
      memo: item.memo || '',
      explanation: item.explanation || `Exercice généré (${providerTag}).`,
      xp: Number(item.xp || 30)
    }, providerTag);
  } catch (err) {
    pickCodeQuestion('Local (repli)');
    showAlert(
      mode === 'gemini'
        ? `Gemini indisponible (${err?.message || 'erreur'}) — repli sur le catalogue local.`
        : `Service IA indisponible (${err?.message || 'erreur'}) — repli sur le catalogue local.`
    );
  } finally {
    isGeneratingAi = false;
    if (regenBtn) {
      regenBtn.disabled = false;
      regenBtn.innerHTML = '🔄 Régénérer une question';
    }
  }
}

function pickCodeQuestion(label = 'Local') {
  const pool = getFilteredCodeTemplates();
  const domainFallback = CODE_TEMPLATES.filter((t) => t.domain === state.activeCodeDomain);
  const list = pool.length ? pool : (domainFallback.length ? domainFallback : CODE_TEMPLATES);
  const candidates = list.filter((item) => !currentCodeQ || item.id !== currentCodeQ.id);
  const picked = (candidates.length ? candidates : list)[Math.floor(Math.random() * (candidates.length ? candidates.length : list.length))];
  displayCodeQuestion(picked, label);
}

function renderCodeReference() {
  const refBody = $('codeRefBody');
  if (!refBody) return;
  const domMeta = CODE_DOMAINS[state.activeCodeDomain] || {};
  if ($('codeRefTitle')) $('codeRefTitle').textContent = `📘 Mémo — ${domMeta.label || state.activeCodeDomain}`;
  refBody.innerHTML = `
    <p style="font-size:.84rem;color:var(--tx2);margin-top:0;">${escapeHtml(domMeta.desc || 'Atelier pratique de programmation.')}</p>
    ${currentCodeQ && currentCodeQ.memo ? `<pre class="sol-pre"><code>${escapeHtml(currentCodeQ.memo)}</code></pre>` : ''}
  `;
}

function handleValidateCode() {
  if (!currentCodeQ || !$('codeEditor') || !$('codeFbBox')) return;
  const code = $('codeEditor').value.trim();
  if (!code) {
    $('codeFbBox').className = 'fb ko';
    $('codeFbBox').classList.remove('hidden');
    $('codeFbBox').innerHTML = `<strong>⚠️ Écris du code avant de valider.</strong>`;
    return;
  }
  const upper = code.toUpperCase();
  const required = currentCodeQ.requiredTokens || [];
  const missing = required.filter((tok) => !upper.includes(tok.toUpperCase()));
  const ok = missing.length === 0 && code.length >= 10;
  const first = !state.solvedCodeIds.includes(currentCodeQ.id);
  const pts = ok ? (first ? (currentCodeQ.xp || 25) : 5) : 0;

  if (ok && first) {
    state.solvedCodeIds.push(currentCodeQ.id);
    setStatusBadge($('codeStatusLbl'), true, 'À résoudre', '✅ Déjà validé');
  }
  awardPoints(pts, ok);

  $('codeFbBox').className = `fb ${ok ? 'ok' : 'ko'}`;
  $('codeFbBox').classList.remove('hidden');
  $('codeFbBox').innerHTML = `
    <div class="flex-bt">
      <strong>${ok ? '✅ Code validé !' : '❌ Éléments manquants'}</strong>
      ${ok ? `<span class="pill ai">+${pts} XP</span>` : ''}
    </div>
    <p class="res-note">${ok ? escapeHtml(currentCodeQ.explanation || '') : `Vérifie la présence de : ${escapeHtml(missing.join(', '))}`}</p>
  `;
}

function handleShowCodeSolution() {
  if (!currentCodeQ || !$('codeFbBox')) return;
  $('codeFbBox').className = 'fb info';
  $('codeFbBox').classList.remove('hidden');
  $('codeFbBox').innerHTML = `
    <strong>💡 Exemple de solution</strong>
    <pre class="sol-pre"><code>${escapeHtml(currentCodeQ.solution || '')}</code></pre>
    <p class="res-note">${escapeHtml(currentCodeQ.explanation || '')}</p>
  `;
}

function getActiveWampDb() {
  const dbs = state.wamp.databases;
  if (!dbs[state.wamp.activeDb]) {
    state.wamp.activeDb = Object.keys(dbs)[0];
  }
  return dbs[state.wamp.activeDb];
}

function renderWampView() {
  const wamp = state.wamp;
  const db = getActiveWampDb();
  const dbNames = Object.keys(wamp.databases);

  if ($('wampMainLed')) $('wampMainLed').classList.toggle('warn', !wamp.running);
  if ($('sbWampLed')) $('sbWampLed').classList.toggle('warn', !wamp.running);
  if ($('sbWampDbLbl')) $('sbWampDbLbl').textContent = wamp.activeDb;
  if ($('wampDbCount')) $('wampDbCount').textContent = String(dbNames.length);
  if ($('pmaActiveDbPill')) $('pmaActiveDbPill').textContent = `BDD: ${wamp.activeDb}`;
  if ($('pmaActiveTblPill')) {
    if (wamp.activeTable && db.tables[wamp.activeTable]) {
      $('pmaActiveTblPill').textContent = `Table: ${wamp.activeTable}`;
      $('pmaActiveTblPill').classList.remove('hidden');
    } else {
      $('pmaActiveTblPill').classList.add('hidden');
    }
  }

  if ($('pmaTree')) {
    $('pmaTree').innerHTML = dbNames.map((dName) => {
      const isAct = dName === wamp.activeDb;
      const tNames = Object.keys(wamp.databases[dName].tables || {});
      return `
        <div>
          <div class="pma-tree-item ${isAct ? 'active' : ''}" data-wampdb="${escapeHtml(dName)}">
            <span>🗄️ <span class="mono">${escapeHtml(dName)}</span></span>
            <span class="pill">${tNames.length}</span>
          </div>
          ${isAct ? `
            <div class="pma-sub">
              ${tNames.map((t) => `
                <div class="pma-tree-item ${wamp.activeTable === t ? 'active' : ''}" data-wamptbl="${escapeHtml(t)}">
                  <span>📄 <span class="mono">${escapeHtml(t)}</span></span>
                </div>
              `).join('')}
            </div>
          ` : ''}
        </div>
      `;
    }).join('');

    $('pmaTree').querySelectorAll('[data-wampdb]').forEach((el) => {
      el.addEventListener('click', () => {
        wamp.activeDb = el.dataset.wampdb;
        const firstTbl = Object.keys(wamp.databases[wamp.activeDb].tables || {})[0] || '';
        wamp.activeTable = firstTbl;
        saveState();
        renderWampView();
      });
    });

    $('pmaTree').querySelectorAll('[data-wamptbl]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        wamp.activeTable = el.dataset.wamptbl;
        wamp.activeTab = 'browse';
        saveState();
        renderWampView();
      });
    });
  }

  document.querySelectorAll('.pma-tab').forEach((t) => {
    t.classList.toggle('active', t.dataset.pmatab === wamp.activeTab);
  });

  renderPmaPanel(db);
}

function renderPmaPanel(db) {
  const panel = $('pmaPanel');
  if (!panel) return;
  const tab = state.wamp.activeTab || 'overview';
  const tblNames = Object.keys(db.tables || {});
  const curTbl = db.tables[state.wamp.activeTable] || db.tables[tblNames[0]];

  if (tab === 'overview') {
    panel.innerHTML = `
      <div class="tbl-wrap" style="margin-bottom:14px;">
        <table>
          <thead><tr><th>Table</th><th>Clé primaire</th><th>Colonnes</th><th>Lignes</th></tr></thead>
          <tbody>
            ${tblNames.map((t) => {
              const info = db.tables[t];
              return `<tr>
                <td class="mono"><strong>${escapeHtml(t)}</strong></td>
                <td class="mono">${escapeHtml(info.pk || '—')}</td>
                <td class="mono">${escapeHtml((info.cols || []).join(', '))}</td>
                <td>${(info.rows || []).length}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
      <div class="card" style="background:var(--elev);">
        <strong style="font-size:.9rem;">➕ Créer une nouvelle table dans <span class="mono">${escapeHtml(state.wamp.activeDb)}</span></strong>
        <div class="row" style="margin-top:8px;">
          <input type="text" id="newTblName" class="wamp-in" placeholder="Nom de la table (ex: produit)" style="max-width:240px;">
          <input type="text" id="newTblCols" class="wamp-in" placeholder="Colonnes séparées par virgule (ex: id, nom, prix)" style="max-width:340px;">
          <button type="button" id="createTblBtn" class="btn btn-ok">Créer la table</button>
        </div>
      </div>
    `;
    $('createTblBtn')?.addEventListener('click', () => {
      const tName = ($('newTblName')?.value || '').trim().replace(/[^a-zA-Z0-9_]/g, '_');
      const colsRaw = ($('newTblCols')?.value || '').split(',').map((s) => s.trim()).filter(Boolean);
      if (!tName || !colsRaw.length) return;
      db.tables[tName] = {
        cols: colsRaw,
        types: Object.fromEntries(colsRaw.map((c, idx) => [c, idx === 0 ? 'NUMBER' : 'TEXT'])),
        pk: colsRaw[0],
        fk: {},
        rows: []
      };
      state.wamp.activeTable = tName;
      saveState();
      renderWampView();
    });
  } else if (tab === 'browse' && curTbl) {
    panel.innerHTML = `
      <div class="tbl-wrap">
        <table>
          <thead><tr>${curTbl.cols.map((c) => `<th>${escapeHtml(c)}</th>`).join('')}</tr></thead>
          <tbody>
            ${(curTbl.rows || []).map((r) => `<tr>${curTbl.cols.map((c) => `<td class="mono">${escapeHtml(r[c] ?? 'NULL')}</td>`).join('')}</tr>`).join('')}
          </tbody>
        </table>
      </div>
    `;
  } else if (tab === 'structure' && curTbl) {
    panel.innerHTML = `
      <div class="tbl-wrap">
        <table>
          <thead><tr><th>Colonne</th><th>Type</th><th>Clé</th></tr></thead>
          <tbody>
            ${curTbl.cols.map((c) => {
              const isPk = curTbl.pk === c;
              const fkRef = curTbl.fk && curTbl.fk[c];
              return `<tr>
                <td class="mono"><strong>${escapeHtml(c)}</strong></td>
                <td class="mono">${escapeHtml((curTbl.types && curTbl.types[c]) || 'TEXT')}</td>
                <td>${isPk ? '<span class="key-tag">PRIMARY</span>' : fkRef ? `<span class="key-tag fk">FK → ${escapeHtml(fkRef)}</span>` : '—'}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  } else if (tab === 'insert' && curTbl) {
    panel.innerHTML = `
      <div class="row" style="flex-direction:column;align-items:stretch;gap:8px;">
        ${curTbl.cols.map((c) => `
          <label style="display:flex;align-items:center;gap:10px;font-size:.82rem;">
            <span class="mono" style="min-width:120px;">${escapeHtml(c)}</span>
            <input type="text" class="wamp-in pma-ins-val" data-col="${escapeHtml(c)}" placeholder="Valeur pour ${escapeHtml(c)}">
          </label>
        `).join('')}
        <div class="row" style="margin-top:6px;">
          <button type="button" id="pmaInsertSubmit" class="btn btn-ok">Insérer la ligne</button>
        </div>
      </div>
    `;
    $('pmaInsertSubmit')?.addEventListener('click', () => {
      const newRow = {};
      panel.querySelectorAll('.pma-ins-val').forEach((inp) => {
        const val = inp.value.trim();
        newRow[inp.dataset.col] = val === '' ? null : (/^-?\d+(\.\d+)?$/.test(val) ? Number(val) : val);
      });
      curTbl.rows.push(newRow);
      state.wamp.activeTab = 'browse';
      saveState();
      renderWampView();
    });
  } else {
    const defaultTbl = curTbl ? Object.keys(db.tables).find((k) => db.tables[k] === curTbl) || 'employer' : 'employer';
    panel.innerHTML = `
      <textarea id="pmaSqlArea" style="min-height:120px;">SELECT * FROM ${escapeHtml(defaultTbl)};</textarea>
      <div class="row" style="margin-top:8px;">
        <button type="button" id="pmaRunSqlBtn" class="btn btn-primary">Exécuter</button>
      </div>
      <div id="pmaSqlOut" style="margin-top:10px;"></div>
    `;
    $('pmaRunSqlBtn')?.addEventListener('click', () => {
      const out = $('pmaSqlOut');
      const sqlTxt = ($('pmaSqlArea')?.value || '').trim();
      if (!out) return;
      const localRows = Object.fromEntries(
        Object.entries(db.tables || {}).map(([k, v]) => [k.toLowerCase(), v.rows || []])
      );
      const selRes = evalSelect(sqlTxt, localRows);
      if (selRes) {
        out.innerHTML = renderSelectResultHtml(selRes);
      } else {
        out.innerHTML = `<div class="fb info">Requête traitée sur la base <span class="mono">${escapeHtml(state.wamp.activeDb)}</span>.</div>`;
      }
    });
  }
}

function exportSqlDump() {
  const db = getActiveWampDb();
  const lines = [`-- Dump SQL IQ Lab (${state.wamp.activeDb})`, ''];
  Object.entries(db.tables || {}).forEach(([tName, tbl]) => {
    lines.push(`CREATE TABLE ${tName} (`);
    lines.push((tbl.cols || []).map((c) => `  ${c} ${tbl.types?.[c] === 'NUMBER' ? 'DECIMAL(10,2)' : 'VARCHAR(100)'}${tbl.pk === c ? ' PRIMARY KEY' : ''}`).join(',\n'));
    lines.push(');\n');
    (tbl.rows || []).forEach((r) => {
      const vals = (tbl.cols || []).map((c) => {
        const v = r[c];
        if (v === null || v === undefined) return 'NULL';
        return typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`;
      }).join(', ');
      lines.push(`INSERT INTO ${tName} (${(tbl.cols || []).join(', ')}) VALUES (${vals});`);
    });
    lines.push('');
  });

  const blob = new Blob([lines.join('\n')], { type: 'application/sql;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${state.wamp.activeDb}.sql`;
  a.click();
  URL.revokeObjectURL(url);
}

async function checkAiConnection() {
  const statusEl = $('apiStatus');
  if (statusEl) statusEl.textContent = 'Vérification du service IA hybride en cours...';
  try {
    const resp = await fetch(`${AI_API_BASE}/api/health`, { method: 'GET' });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    aiProviders = {
      gemini: Boolean(data.providers?.gemini),
      cloudflare: Boolean(data.providers?.cloudflare)
    };
    aiAvailable = data.status === 'ok' && (aiProviders.gemini || aiProviders.cloudflare);

    if (statusEl) {
      const activeList = [
        aiProviders.gemini ? 'Gemini' : null,
        aiProviders.cloudflare ? 'Cloudflare Workers AI' : null
      ].filter(Boolean).join(' + ');
      statusEl.textContent = aiAvailable
        ? `✅ Worker joignable : ${activeList} actifs (+ moteur SQL local).`
        : '⚠️ Worker joignable mais aucun fournisseur IA actif — moteur local utilisé.';
    }
  } catch {
    aiAvailable = false;
    aiProviders = { gemini: false, cloudflare: false };
    if (statusEl) {
      statusEl.textContent = 'ℹ️ Service distant indisponible — moteur SQL local actif.';
    }
  }

  updateModePill();
  if ($('bEngine') && currentQ) {
    $('bEngine').textContent = getDefaultEngineLabel();
  }
  if ($('cEnginePill') && currentCodeQ) {
    $('cEnginePill').textContent = getDefaultEngineLabel();
  }
}

function bindWampTabTriggers() {
  const triggerWamp = (e) => {
    e.preventDefault();
    setActiveTab('wamp');
  };

  $('miniWampBtn')?.addEventListener('click', triggerWamp);
  $('tabWampBtn')?.addEventListener('click', triggerWamp);

  document.querySelectorAll('[data-tab="wamp"], [data-view="wamp"]').forEach((el) => {
    el.addEventListener('click', triggerWamp);
  });

  document.querySelectorAll('.left-sidebar button, .left-sidebar a, aside button, aside a').forEach((el) => {
    if (/serveur\s+wamp/i.test(el.textContent || '')) {
      el.addEventListener('click', triggerWamp);
    }
  });
}

function bindEvents() {
  $('sbToggleBtn')?.addEventListener('click', () => {
    state.sidebarCollapsed = !state.sidebarCollapsed;
    applySidebarState();
    saveState();
  });

  $('tabSqlBtn')?.addEventListener('click', () => setActiveTab('sql'));
  $('tabDdlBtn')?.addEventListener('click', () => setActiveTab('ddl'));
  $('tabModelBtn')?.addEventListener('click', () => setActiveTab('model'));
  $('tabCourseBtn')?.addEventListener('click', () => setActiveTab('course'));

  $('miniCourseBtn')?.addEventListener('click', () => setActiveTab('course'));
  $('miniSqlBtn')?.addEventListener('click', () => setActiveTab('sql'));
  $('miniCodeBtn')?.addEventListener('click', () => setActiveTab('code'));
  $('miniDdlBtn')?.addEventListener('click', () => setActiveTab('ddl'));
  $('miniModelBtn')?.addEventListener('click', () => setActiveTab('model'));
  bindWampTabTriggers();

  document.querySelectorAll('#allDomainsNav .domain-btn[data-cdom]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeCodeDomain = btn.dataset.cdom;
      if ($('codeDomQuickSel')) $('codeDomQuickSel').value = state.activeCodeDomain;
      saveState();
      setActiveTab('code');
      if (normalizeGenMode(state.genMode) === 'local') pickCodeQuestion('Local');
      else generateCodeQuestionWithAI();
    });
  });

  $('regenBtn')?.addEventListener('click', generateSqlQuestionWithAI);
  $('hintBtn')?.addEventListener('click', () => $('hintBox')?.classList.toggle('hidden'));
  $('clearBtn')?.addEventListener('click', () => {
    if ($('editor')) $('editor').value = '';
  });
  $('valBtn')?.addEventListener('click', handleValidateSql);
  $('solBtn')?.addEventListener('click', handleShowSqlSolution);

  $('editor')?.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleValidateSql();
    }
  });

  $('schemaBtn')?.addEventListener('click', () => {
    state.schemaCollapsed = !state.schemaCollapsed;
    $('schemaBtn').textContent = state.schemaCollapsed ? 'Déplier' : 'Replier';
    renderSchema();
  });

  $('restoreDbBtn')?.addEventListener('click', () => {
    dbRows = getDbRowsForKit(state.schemaKit || 'complet');
    customDbActive = false;
    renderSchema();
    hideAlert();
  });

  $('diffSel')?.addEventListener('change', (e) => {
    state.diff = e.target.value;
    saveState();
    pickSqlQuestion('Local');
  });

  $('conceptSel')?.addEventListener('change', (e) => {
    state.concept = e.target.value;
    saveState();
    pickSqlQuestion('Local');
  });

  $('ddlCatSel')?.addEventListener('change', (e) => {
    state.ddlCat = e.target.value;
    saveState();
    pickDdlQuestion();
  });
  $('regenDdlBtn')?.addEventListener('click', pickDdlQuestion);
  $('ddlHintBtn')?.addEventListener('click', () => $('ddlHintBox')?.classList.toggle('hidden'));
  $('clearDdlBtn')?.addEventListener('click', () => {
    if ($('ddlEditor')) $('ddlEditor').value = '';
  });
  $('valDdlBtn')?.addEventListener('click', handleValidateDdl);
  $('solDdlBtn')?.addEventListener('click', () => {
    if (!currentDdl || !$('ddlFbBox')) return;
    $('ddlFbBox').className = 'fb info';
    $('ddlFbBox').classList.remove('hidden');
    $('ddlFbBox').innerHTML = `<strong>💡 Solution</strong><pre class="sol-pre">${highlightSqlTokens(currentDdl.solution || '')}</pre>`;
  });
  $('ddlEditor')?.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleValidateDdl();
    }
  });

  $('scenarioSel')?.addEventListener('change', (e) => {
    state.scenarioId = e.target.value;
    state.modelStep = 1;
    state.mStep1Answers = {};
    saveState();
    renderModelView();
  });
  $('nextScenarioBtn')?.addEventListener('click', () => {
    const idx = MODEL_SCENARIOS.findIndex((s) => s.id === state.scenarioId);
    const next = MODEL_SCENARIOS[(idx + 1) % MODEL_SCENARIOS.length];
    state.scenarioId = next.id;
    state.modelStep = 1;
    state.mStep1Answers = {};
    saveState();
    renderModelView();
  });

  const syncCourseLevel = (lvl) => {
    state.courseLevel = lvl;
    saveState();
    renderCourseView();
  };
  const syncCourseDomain = (dom) => {
    state.courseDomain = dom;
    saveState();
    renderCourseView();
  };
  $('courseLvlSel')?.addEventListener('change', (e) => syncCourseLevel(e.target.value));
  $('courseDomainSel')?.addEventListener('change', (e) => syncCourseDomain(e.target.value));
  $('courseTopDomSel')?.addEventListener('change', (e) => syncCourseDomain(e.target.value));
  document.querySelectorAll('.lvl-btn[data-clvl]').forEach((btn) => {
    btn.addEventListener('click', () => syncCourseLevel(btn.dataset.clvl));
  });

  $('codeDiffSel')?.addEventListener('change', (e) => {
    state.codeDiff = e.target.value;
    saveState();
    pickCodeQuestion('Local');
  });
  $('codeDomQuickSel')?.addEventListener('change', (e) => {
    state.activeCodeDomain = e.target.value;
    saveState();
    pickCodeQuestion('Local');
  });
  $('openDomainCourseBtn')?.addEventListener('click', () => {
    state.courseDomain = state.activeCodeDomain;
    saveState();
    setActiveTab('course');
  });
  $('regenCodeBtn')?.addEventListener('click', generateCodeQuestionWithAI);
  $('codeHintBtn')?.addEventListener('click', () => $('codeHintBox')?.classList.toggle('hidden'));
  $('clearCodeBtn')?.addEventListener('click', () => {
    if ($('codeEditor')) $('codeEditor').value = '';
  });
  $('valCodeBtn')?.addEventListener('click', handleValidateCode);
  $('solCodeBtn')?.addEventListener('click', handleShowCodeSolution);
  $('codeEditor')?.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleValidateCode();
    }
  });

  $('wampRestartBtn')?.addEventListener('click', () => {
    state.wamp.running = true;
    saveState();
    renderWampView();
    showAlert('Services Apache 2.4, MariaDB 10.11 et PHP 8.3 redémarrés.');
  });
  $('wampSyncSqlBtn')?.addEventListener('click', () => {
    const db = getActiveWampDb();
    if (db && db.tables) {
      dbRows = Object.fromEntries(
        Object.entries(db.tables).map(([k, v]) => [k.toLowerCase(), (v.rows || []).map((r) => ({ ...r }))])
      );
      customDbActive = true;
      setActiveTab('sql');
      renderSchema();
      pickSqlQuestion('Local');
      showAlert(`Base "${state.wamp.activeDb}" chargée dans l'éditeur SQL.`);
    }
  });
  $('wampDumpBtn')?.addEventListener('click', exportSqlDump);
  $('sbExportSqlBtn')?.addEventListener('click', exportSqlDump);

  $('createDbBtn')?.addEventListener('click', () => {
    const raw = ($('newDbInput')?.value || '').trim().replace(/[^a-zA-Z0-9_]/g, '_');
    if (!raw) return;
    if (!state.wamp.databases[raw]) {
      state.wamp.databases[raw] = { tables: {} };
    }
    state.wamp.activeDb = raw;
    state.wamp.activeTable = '';
    $('newDbInput').value = '';
    saveState();
    renderWampView();
  });

  $('dropDbBtn')?.addEventListener('click', () => {
    const names = Object.keys(state.wamp.databases);
    if (names.length <= 1) {
      showAlert('Impossible de supprimer la dernière base de données.');
      return;
    }
    delete state.wamp.databases[state.wamp.activeDb];
    state.wamp.activeDb = Object.keys(state.wamp.databases)[0];
    state.wamp.activeTable = '';
    saveState();
    renderWampView();
  });

  document.querySelectorAll('.pma-tab').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      state.wamp.activeTab = tabBtn.dataset.pmatab;
      saveState();
      renderWampView();
    });
  });

  $('settingsBtn')?.addEventListener('click', () => {
    applyUiSettings();
    $('settingsModal')?.classList.remove('hidden');
  });
  $('closeSettingsBtn')?.addEventListener('click', () => $('settingsModal')?.classList.add('hidden'));
  $('doneSettingsBtn')?.addEventListener('click', () => $('settingsModal')?.classList.add('hidden'));

  $('themeSel')?.addEventListener('change', (e) => {
    state.ui.theme = e.target.value;
    state.ui.fontPattern = 'auto';
    state.ui.fontColor = '';
    state.ui.fontHue = null;
    applyUiSettings();
    saveState();
  });

  $('scaleRange')?.addEventListener('input', (e) => {
    state.ui.scale = Number(e.target.value);
    applyUiSettings();
    saveState();
  });

  $('fontRange')?.addEventListener('input', (e) => {
    state.ui.fontSize = Number(e.target.value);
    applyUiSettings();
    saveState();
  });

  $('examChk')?.addEventListener('change', (e) => {
    state.ui.examMode = Boolean(e.target.checked);
    applyUiSettings();
    saveState();
  });

  $('resetUiBtn')?.addEventListener('click', () => {
    state.ui = { ...defaultState().ui };
    applyUiSettings();
    saveState();
  });

  $('apiBtn')?.addEventListener('click', () => {
    $('apiModal')?.classList.remove('hidden');
    checkAiConnection();
  });
  $('closeModalBtn')?.addEventListener('click', () => $('apiModal')?.classList.add('hidden'));
  $('cancelKeyBtn')?.addEventListener('click', () => $('apiModal')?.classList.add('hidden'));
  $('checkAIButton')?.addEventListener('click', checkAiConnection);

  $('resetBtn')?.addEventListener('click', () => {
    const activeKit = SCHEMA_KITS[state.schemaKit] ? state.schemaKit : 'complet';
    state = { ...defaultState(), schemaKit: activeKit };
    dbRows = getDbRowsForKit(state.schemaKit);
    customDbActive = false;
    saveState();
    ensureSchemaKitControls();
    ensureGenModeSelectors();
    applyUiSettings();
    applySidebarState();
    updateHeaderStats();
    populateScenarioSelect();
    pickSqlQuestion('Local');
    renderSchema();
    setActiveTab('sql');
    showAlert('Progression réinitialisée.');
  });

  $('closeAlertBtn')?.addEventListener('click', hideAlert);
}

function init() {
  currentUser = loadSession();
  if (currentUser && currentUser.username) {
    const acc = loadAccounts()[getUserKey(currentUser.username)];
    if (acc && acc.progress) applyProgressSnapshot(acc.progress);
  }

  ensureAccountUi();
  initFeedbackModal();
  ensureSchemaKitControls();
  ensureGenModeSelectors();
  applyUiSettings();
  applySidebarState();
  updateHeaderStats();
  populateScenarioSelect();

  if ($('diffSel')) $('diffSel').value = state.diff;
  if ($('conceptSel')) $('conceptSel').value = state.concept;
  if ($('ddlCatSel')) $('ddlCatSel').value = state.ddlCat;
  if ($('codeDiffSel')) $('codeDiffSel').value = state.codeDiff;
  if ($('codeDomQuickSel')) $('codeDomQuickSel').value = state.activeCodeDomain;

  renderKeywordBar('kwBar', SQL_KEYWORDS, 'editor');
  renderKeywordBar('ddlKwBar', DDL_KEYWORDS, 'ddlEditor');

  pickSqlQuestion('Local');
  renderSchema();
  setActiveTab(state.activeTab || 'sql');
  bindEvents();
  checkAiConnection();
}

init();
