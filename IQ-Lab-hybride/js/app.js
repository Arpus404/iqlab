import {
    cloneDefaultDbRows,
    parseLit,
    splitTopLevel,
    matchWhere,
    evalSelect as runSelect,
    evalDML as runDML,
    normSQL,
    sameSelectResult as compareSelectResult,
    sameDmlResult as compareDmlResult
} from './sql-engine.js';

(() => {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const on = (id, event, fn) => {
        const el = $(id);
        if (el) el.addEventListener(event, fn);
        return el;
    };

    /* =====================================================================
       1. DONNÉES DE RÉFÉRENCE, JEUX DE TABLES FICTIFS & ÉTAT GLOBAL
       ===================================================================== */
    const AI_API_BASE = 'https://iqlab.arpus.workers.dev';
    try { sessionStorage.removeItem('sql_rev_gemini_key'); } catch (_) {}
    let aiHealth = { checked: false, gemini: false, cloudflare: false };
    const ST_STATS = 'sql_rev_stats_v2';
    const ST_UI = 'sql_rev_ui_v2';
    const WAMP_STORAGE = 'sql_rev_wamp_dbs_v3';
    const VALID_THEMES = [
        'nuit-ardoise', 'clair-papier', 'foret-emeraude', 'dracula-violet',
        'nord-polaire', 'terminal-matrix', 'ambre-solaire', 'ocean-abysses',
        'cerise-nocturne', 'sepia-doux'
    ];

    const DOMAIN_LABELS = {
        SQL: '⚡ SQL & Modélisation',
        CPP: '⚙️ C++ POO',
        MICROPYTHON: '🔌 MicroPython (ESP32)',
        PYTHON: '🐍 Python',
        WEB: '🌐 HTML / CSS / JS',
        PHPAJAX: '🐘 PHP / AJAX',
        FLASK: '🌶️ Flask / Jinja2'
    };

    const HIGHLIGHT_TOKEN_RX = /(\b(?:SELECT|DISTINCT|FROM|WHERE|AND|OR|BETWEEN|IN|NOT IN|LIKE|NOT LIKE|IS NULL|IS NOT NULL|ORDER BY|GROUP BY|HAVING|INNER JOIN|JOIN|ON|ASC|DESC|LIMIT|COUNT|MIN|MAX|AVG|SUM|CONCAT|LENGTH|SUBSTRING|UPPER|LOWER|INSERT INTO|INTO|VALUES|UPDATE|SET|DELETE FROM|DELETE|CREATE DATABASE|CREATE TABLE|ALTER TABLE|ADD COLUMN|ADD|MODIFY COLUMN|MODIFY|CHANGE|RENAME TABLE|TO|DROP COLUMN|DROP TABLE|DROP|PRIMARY KEY|FOREIGN KEY|REFERENCES|NOT NULL|NULL|UNIQUE|DEFAULT|AUTO_INCREMENT|GRANT|REVOKE|INT|INTEGER|SMALLINT|REAL|VARCHAR|CHAR|TEXT|DATE|TIME|INTERVAL|DATETIME|FLOAT|DECIMAL|BOOLEAN|class|public|private|protected|virtual|override|void|bool|std|string|cout|endl|def|return|import|from|if|elif|else|for|while|try|except|with|as|async|await|fetch|function|const|let|document|querySelector|addEventListener|echo|foreach|PDO|prepare|execute|render_template|jsonify|request|route|extends|block|endblock)\b|'[^']*'|"[^"]*"|\b\d+(?:\.\d+)?\b)/gi;

    const DEFAULT_SCHEMA_META = [
        { name: 'Employer', cls: 'c-cap', pk: 'PK: Id', fk: 'FK: Ref', sig: 'Id (INT), Nom (VARCHAR), Prenom (VARCHAR), Age (INT), Salaire (FLOAT), Ville (VARCHAR), Code_postal (VARCHAR), Ref (VARCHAR)' },
        { name: 'Achat', cls: 'c-mes', pk: 'PK: id', fk: '', sig: 'id (INT), client (VARCHAR), tarif (FLOAT), date (DATE)' },
        { name: 'Agence', cls: 'c-mnd', pk: 'PK: Ref', fk: '', sig: 'Ref (VARCHAR), Localite (VARCHAR), Region (VARCHAR)' },
        { name: 'Utilisateur', cls: 'c-cap', pk: 'PK: Id', fk: '', sig: 'Id (INT), Nom (VARCHAR), Prenom (VARCHAR), Email (VARCHAR), Age (INT), Pays (VARCHAR), Ville (VARCHAR), Code_postal (VARCHAR)' }
    ];

    const DATASET_PACKS = {
        cours: {
            label: '📚 Cours SQL (Employer, Achat, Agence, Utilisateur)',
            dbName: 'cours_sql',
            schemaMeta: DEFAULT_SCHEMA_META,
            getRows: () => cloneDefaultDbRows(),
            getWampDb: () => ({
                Employer: {
                    cols: [
                        { name: 'Id', type: 'INT', len: '', pk: true, ai: true, fk: '' },
                        { name: 'Nom', type: 'VARCHAR', len: '100', pk: false, ai: false, fk: '' },
                        { name: 'Prenom', type: 'VARCHAR', len: '100', pk: false, ai: false, fk: '' },
                        { name: 'Age', type: 'INT', len: '', pk: false, ai: false, fk: '' },
                        { name: 'Salaire', type: 'FLOAT', len: '', pk: false, ai: false, fk: '' },
                        { name: 'Ville', type: 'VARCHAR', len: '100', pk: false, ai: false, fk: '' },
                        { name: 'Code_postal', type: 'VARCHAR', len: '10', pk: false, ai: false, fk: '' },
                        { name: 'Ref', type: 'VARCHAR', len: '20', pk: false, ai: false, fk: 'Agence.Ref' }
                    ],
                    rows: cloneDefaultDbRows().employer
                },
                Achat: {
                    cols: [
                        { name: 'id', type: 'INT', len: '', pk: true, ai: true, fk: '' },
                        { name: 'client', type: 'VARCHAR', len: '80', pk: false, ai: false, fk: '' },
                        { name: 'tarif', type: 'FLOAT', len: '', pk: false, ai: false, fk: '' },
                        { name: 'date', type: 'DATE', len: '', pk: false, ai: false, fk: '' }
                    ],
                    rows: cloneDefaultDbRows().achat
                },
                Agence: {
                    cols: [
                        { name: 'Ref', type: 'VARCHAR', len: '20', pk: true, ai: false, fk: '' },
                        { name: 'Localite', type: 'VARCHAR', len: '80', pk: false, ai: false, fk: '' },
                        { name: 'Region', type: 'VARCHAR', len: '100', pk: false, ai: false, fk: '' }
                    ],
                    rows: cloneDefaultDbRows().agence
                },
                Utilisateur: {
                    cols: [
                        { name: 'Id', type: 'INT', len: '', pk: true, ai: true, fk: '' },
                        { name: 'Nom', type: 'VARCHAR', len: '100', pk: false, ai: false, fk: '' },
                        { name: 'Prenom', type: 'VARCHAR', len: '100', pk: false, ai: false, fk: '' },
                        { name: 'Email', type: 'VARCHAR', len: '255', pk: false, ai: false, fk: '' },
                        { name: 'Age', type: 'INT', len: '', pk: false, ai: false, fk: '' },
                        { name: 'Pays', type: 'VARCHAR', len: '50', pk: false, ai: false, fk: '' },
                        { name: 'Ville', type: 'VARCHAR', len: '100', pk: false, ai: false, fk: '' },
                        { name: 'Code_postal', type: 'VARCHAR', len: '10', pk: false, ai: false, fk: '' }
                    ],
                    rows: cloneDefaultDbRows().utilisateur
                }
            })
        },
        universite: {
            label: '🎓 Université Fictive (Etudiant, Cours, Inscription)',
            dbName: 'universite_lab',
            schemaMeta: [
                { name: 'Etudiant', cls: 'c-cap', pk: 'PK: id_etudiant', fk: '', sig: 'id_etudiant (INT), nom (VARCHAR), filiere (VARCHAR), promo (INT)' },
                { name: 'Cours', cls: 'c-mnd', pk: 'PK: code_cours', fk: '', sig: 'code_cours (VARCHAR), intitule (VARCHAR), credits (INT), semestre (VARCHAR)' },
                { name: 'Inscription', cls: 'c-mes', pk: 'PK: id_insc', fk: 'FK: id_etudiant, code_cours', sig: 'id_insc (INT), id_etudiant (INT), code_cours (VARCHAR), note (FLOAT)' }
            ],
            getRows: () => ({
                etudiant: [
                    { id_etudiant: 1, nom: 'Durand', filiere: 'Informatique', promo: 2026 },
                    { id_etudiant: 2, nom: 'Moreau', filiere: 'Informatique', promo: 2026 },
                    { id_etudiant: 3, nom: 'Bernard', filiere: 'Réseaux', promo: 2025 },
                    { id_etudiant: 4, nom: 'Petit', filiere: 'Data', promo: 2026 }
                ],
                cours: [
                    { code_cours: 'SQL101', intitule: 'Bases de Données', credits: 6, semestre: 'S1' },
                    { code_cours: 'NET202', intitule: 'Réseaux IP', credits: 5, semestre: 'S2' },
                    { code_cours: 'PY303', intitule: 'Python & API', credits: 6, semestre: 'S2' }
                ],
                inscription: [
                    { id_insc: 10, id_etudiant: 1, code_cours: 'SQL101', note: 16.5 },
                    { id_insc: 11, id_etudiant: 1, code_cours: 'PY303', note: 15.0 },
                    { id_insc: 12, id_etudiant: 2, code_cours: 'SQL101', note: 12.0 },
                    { id_insc: 13, id_etudiant: 3, code_cours: 'NET202', note: 14.5 },
                    { id_insc: 14, id_etudiant: 4, code_cours: 'PY303', note: 18.0 }
                ]
            }),
            getWampDb: () => {
                const r = DATASET_PACKS.universite.getRows();
                return {
                    Etudiant: {
                        cols: [
                            { name: 'id_etudiant', type: 'INT', len: '', pk: true, ai: true, fk: '' },
                            { name: 'nom', type: 'VARCHAR', len: '80', pk: false, ai: false, fk: '' },
                            { name: 'filiere', type: 'VARCHAR', len: '60', pk: false, ai: false, fk: '' },
                            { name: 'promo', type: 'INT', len: '', pk: false, ai: false, fk: '' }
                        ],
                        rows: r.etudiant
                    },
                    Cours: {
                        cols: [
                            { name: 'code_cours', type: 'VARCHAR', len: '15', pk: true, ai: false, fk: '' },
                            { name: 'intitule', type: 'VARCHAR', len: '100', pk: false, ai: false, fk: '' },
                            { name: 'credits', type: 'INT', len: '', pk: false, ai: false, fk: '' },
                            { name: 'semestre', type: 'VARCHAR', len: '10', pk: false, ai: false, fk: '' }
                        ],
                        rows: r.cours
                    },
                    Inscription: {
                        cols: [
                            { name: 'id_insc', type: 'INT', len: '', pk: true, ai: true, fk: '' },
                            { name: 'id_etudiant', type: 'INT', len: '', pk: false, ai: false, fk: 'Etudiant.id_etudiant' },
                            { name: 'code_cours', type: 'VARCHAR', len: '15', pk: false, ai: false, fk: 'Cours.code_cours' },
                            { name: 'note', type: 'FLOAT', len: '', pk: false, ai: false, fk: '' }
                        ],
                        rows: r.inscription
                    }
                };
            }
        },
        logistique: {
            label: '📦 Logistique Fictive (Entrepot, Colis, Livreur)',
            dbName: 'logistique_lab',
            schemaMeta: [
                { name: 'Entrepot', cls: 'c-mnd', pk: 'PK: id_entrepot', fk: '', sig: 'id_entrepot (INT), ville (VARCHAR), capacite (INT)' },
                { name: 'Livreur', cls: 'c-cap', pk: 'PK: id_livreur', fk: 'FK: id_entrepot', sig: 'id_livreur (INT), nom (VARCHAR), zone (VARCHAR), id_entrepot (INT)' },
                { name: 'Colis', cls: 'c-mes', pk: 'PK: id_colis', fk: 'FK: id_livreur', sig: 'id_colis (INT), destinataire (VARCHAR), poids_kg (FLOAT), statut (VARCHAR), id_livreur (INT)' }
            ],
            getRows: () => ({
                entrepot: [
                    { id_entrepot: 1, ville: 'Lyon', capacite: 5000 },
                    { id_entrepot: 2, ville: 'Valence', capacite: 2500 },
                    { id_entrepot: 3, ville: 'Grenoble', capacite: 3200 }
                ],
                livreur: [
                    { id_livreur: 101, nom: 'Lambert', zone: 'Drôme', id_entrepot: 2 },
                    { id_livreur: 102, nom: 'Rousseau', zone: 'Rhône', id_entrepot: 1 },
                    { id_livreur: 103, nom: 'Girard', zone: 'Isère', id_entrepot: 3 }
                ],
                colis: [
                    { id_colis: 501, destinataire: 'Atelier Upie', poids_kg: 12.4, statut: 'EN_TRANSIT', id_livreur: 101 },
                    { id_colis: 502, destinataire: 'Studio Nord', poids_kg: 3.2, statut: 'LIVRE', id_livreur: 102 },
                    { id_colis: 503, destinataire: 'Labo Sud', poids_kg: 24.0, statut: 'EN_TRANSIT', id_livreur: 101 },
                    { id_colis: 504, destinataire: 'Boutique Est', poids_kg: 7.5, statut: 'RETARD', id_livreur: 103 }
                ]
            }),
            getWampDb: () => {
                const r = DATASET_PACKS.logistique.getRows();
                return {
                    Entrepot: {
                        cols: [
                            { name: 'id_entrepot', type: 'INT', len: '', pk: true, ai: true, fk: '' },
                            { name: 'ville', type: 'VARCHAR', len: '80', pk: false, ai: false, fk: '' },
                            { name: 'capacite', type: 'INT', len: '', pk: false, ai: false, fk: '' }
                        ],
                        rows: r.entrepot
                    },
                    Livreur: {
                        cols: [
                            { name: 'id_livreur', type: 'INT', len: '', pk: true, ai: true, fk: '' },
                            { name: 'nom', type: 'VARCHAR', len: '80', pk: false, ai: false, fk: '' },
                            { name: 'zone', type: 'VARCHAR', len: '60', pk: false, ai: false, fk: '' },
                            { name: 'id_entrepot', type: 'INT', len: '', pk: false, ai: false, fk: 'Entrepot.id_entrepot' }
                        ],
                        rows: r.livreur
                    },
                    Colis: {
                        cols: [
                            { name: 'id_colis', type: 'INT', len: '', pk: true, ai: true, fk: '' },
                            { name: 'destinataire', type: 'VARCHAR', len: '100', pk: false, ai: false, fk: '' },
                            { name: 'poids_kg', type: 'FLOAT', len: '', pk: false, ai: false, fk: '' },
                            { name: 'statut', type: 'VARCHAR', len: '30', pk: false, ai: false, fk: '' },
                            { name: 'id_livreur', type: 'INT', len: '', pk: false, ai: false, fk: 'Livreur.id_livreur' }
                        ],
                        rows: r.colis
                    }
                };
            }
        }
    };

    let activePackKey = 'cours';
    let SCHEMA_META = DEFAULT_SCHEMA_META.map(m => ({ ...m }));
    const DB_ROWS = cloneDefaultDbRows();

    function replaceDbRowsWith(nextRows) {
        Object.keys(DB_ROWS).forEach(k => delete DB_ROWS[k]);
        Object.assign(DB_ROWS, nextRows);
    }

    function applyDatasetPack(packKey, { syncWamp = true, reloadExercise = true } = {}) {
        const key = DATASET_PACKS[packKey] ? packKey : 'cours';
        activePackKey = key;
        const pack = DATASET_PACKS[key];
        SCHEMA_META = pack.schemaMeta.map(m => ({ ...m }));
        replaceDbRowsWith(pack.getRows());

        if ($('datasetPackSel')) $('datasetPackSel').value = key;

        if (syncWamp) {
            wampState.dbs[pack.dbName] = pack.getWampDb();
            wampState.activeDb = pack.dbName;
            const tbls = Object.keys(wampState.dbs[pack.dbName]);
            wampState.activeTbl = tbls[0] || '';
            saveWampState();
            if (!$('wampView')?.classList.contains('hidden')) renderWampAll();
        }

        buildSchemaUI();
        if (reloadExercise && !$('sqlView')?.classList.contains('hidden')) {
            regenerate();
        }
    }

    let stats = { ok: 0, tot: 0, streak: 0, xp: 0, mcdDone: 0, ddlDone: 0 };
    let uiPrefs = {
        theme: 'nuit-ardoise',
        scale: 100,
        font: 15,
        boldText: false,
        fontColor: '',
        examMode: false,
        sidebarCollapsed: false
    };
    let cur = null;
    let lastSig = '';
    let solved = false;
    let examTimer = null;
    let examLeft = 90;

    function updateHeader() {
        const lvl = Math.floor((stats.xp || 0) / 100) + 1;
        if ($('lvlDisp')) $('lvlDisp').textContent = String(lvl);
        if ($('xpDisp')) $('xpDisp').textContent = `${stats.xp || 0} XP`;
        if ($('scoreDisp')) $('scoreDisp').textContent = `${stats.ok || 0} / ${stats.tot || 0}`;
        if ($('streakDisp')) $('streakDisp').textContent = `${stats.streak || 0} 🔥`;

        const hasAI = aiHealth.gemini || aiHealth.cloudflare;
        const pill = $('modePill');
        if (pill) {
            pill.textContent = hasAI ? 'IA hybride disponible' : 'Mode local (secours)';
            pill.className = hasAI ? 'pill ai hide-md' : 'pill hide-md';
        }

        const badges = [
            { label: 'Première requête', ok: (stats.ok || 0) >= 1 },
            { label: 'Architecte MCD', ok: (stats.mcdDone || 0) >= 1 },
            { label: 'Maître DDL', ok: (stats.ddlDone || 0) >= 1 },
            { label: 'Série de 5', ok: (stats.streak || 0) >= 5 }
        ];
        const bList = $('badgeList');
        if (bList) {
            bList.replaceChildren();
            let unlockedCount = 0;
            badges.forEach(b => {
                if (b.ok) unlockedCount++;
                const sp = document.createElement('span');
                sp.className = b.ok ? 'bdg unlocked' : 'bdg';
                sp.textContent = `${b.ok ? '✓' : '🔒'} ${b.label}`;
                bList.appendChild(sp);
            });
            if ($('badgeCount')) $('badgeCount').textContent = `${unlockedCount} / ${badges.length}`;
        }
    }

    function renderRichText(target, text) {
        if (!target) return;
        target.replaceChildren();
        for (const part of String(text || '').split(/(`[^`]+`)/g)) {
            if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
                const code = document.createElement('code');
                code.className = 'code-pill';
                code.textContent = part.slice(1, -1);
                target.appendChild(code);
            } else if (part) {
                target.appendChild(document.createTextNode(part));
            }
        }
    }

    function renderHighlightedSQL(target, sql) {
        if (!target) return;
        target.replaceChildren();
        HIGHLIGHT_TOKEN_RX.lastIndex = 0;
        let last = 0;
        let m;
        while ((m = HIGHLIGHT_TOKEN_RX.exec(sql)) !== null) {
            if (m.index > last) target.appendChild(document.createTextNode(sql.slice(last, m.index)));
            const span = document.createElement('span');
            const tok = m[0];
            span.className = (tok.startsWith("'") || tok.startsWith('"')) ? 'tok-str' : (/^\d/.test(tok) ? 'tok-num' : 'tok-kw');
            span.textContent = tok;
            target.appendChild(span);
            last = HIGHLIGHT_TOKEN_RX.lastIndex;
        }
        if (last < sql.length) target.appendChild(document.createTextNode(sql.slice(last)));
    }

    /* =====================================================================
       2. PAGE DE COURS AVEC EXEMPLES CONCRETS & SEUILS (TOUS DOMAINES)
       ===================================================================== */
    const COURSES = {
        'SQL': {
            'Débutant': [
                {
                    title: '0. Zéro SQL : qu\'est-ce qu\'une base, une table, une ligne et une colonne ?',
                    desc: 'Imagine un classeur Excel : une base de données contient des tables (comme des onglets). Chaque table est organisée en colonnes (le type d\'information, ex. `Nom`, `Ville`, `Salaire`) et en lignes (une fiche complète, ex. un employé). SQL est le langage qui permet de demander ou modifier ces informations.',
                    points: [
                        'Une instruction SQL se termine généralement par un point-virgule `;`.',
                        'Les textes (`VARCHAR`, `CHAR`) s\'écrivent entre apostrophes simples : `\'Lille\'`, `\'Dupont\'`.',
                        'Les nombres (`INT`, `FLOAT`) s\'écrivent sans apostrophes : `1500`, `41`.'
                    ],
                    sql: "-- Afficher toutes les colonnes (*) et toutes les lignes de la table Employer\nSELECT *\nFROM Employer;",
                    targetTab: 'sql'
                },
                {
                    title: '1. Choisir uniquement les colonnes utiles (SELECT ... FROM ...)',
                    desc: 'Au lieu d\'afficher toute la fiche avec `*`, on peut lister uniquement les colonnes qui nous intéressent, séparées par des virgules. `SELECT` indique quoi afficher et `FROM` indique dans quelle table chercher.',
                    points: [
                        'Alléger l\'affichage évite de lire des colonnes inutiles.',
                        'Respecte bien l\'orthographe des colonnes de la table (`Nom`, `Prenom`, `Ville`, `Salaire`).'
                    ],
                    sql: "-- Afficher uniquement le nom, le prénom et la ville des employés\nSELECT Nom, Prenom, Ville\nFROM Employer;",
                    targetTab: 'sql'
                },
                {
                    title: '2. Filtrer les lignes avec WHERE (=, !=, >, <, >=, <=)',
                    desc: 'La clause `WHERE` agit comme un filtre : seules les lignes qui respectent la condition sont conservées. On peut comparer des nombres (`>`, `<`, `>=`, `<=`) ou des textes (`=`, `!=`, `<>`).',
                    points: [
                        '`=` vérifie l\'égalité ; `!=` ou `<>` vérifie la différence.',
                        '`Salaire > 1600` ne garde que les salaires strictement supérieurs à `1600`.'
                    ],
                    sql: "-- Employés ayant un salaire strictement supérieur à 1600\nSELECT Nom, Prenom, Salaire\nFROM Employer\nWHERE Salaire > 1600;",
                    targetTab: 'sql'
                },
                {
                    title: '3. Combiner des conditions avec AND et OR',
                    desc: 'Pour poser une question plus précise, on relie plusieurs conditions avec `AND` (toutes les conditions doivent être vraies) ou `OR` (au moins une condition doit être vraie).',
                    points: [
                        'Avec `AND`, la ligne doit remplir les deux critères en même temps.',
                        'Avec `OR`, une ligne correspond dès qu\'un des critères est vrai.'
                    ],
                    sql: "-- Employés situés à Nice ET âgés de plus de 40 ans\nSELECT Nom, Prenom, Age, Ville\nFROM Employer\nWHERE Ville = 'Nice' AND Age > 40;",
                    targetTab: 'sql'
                },
                {
                    title: '4. Trier et limiter les lignes (ORDER BY & LIMIT)',
                    desc: '`ORDER BY` range les résultats selon une colonne : `ASC` trie du plus petit au plus grand (par défaut), `DESC` trie du plus grand au plus petit. `LIMIT` permet de ne garder que les `N` premières lignes.',
                    points: [
                        '`ORDER BY tarif DESC LIMIT 2` affiche les 2 achats les plus élevés.',
                        '`ORDER BY` se place après `FROM` et `WHERE`.'
                    ],
                    sql: "-- Les 2 achats les plus chers dans la table Achat\nSELECT id, client, tarif, date\nFROM Achat\nORDER BY tarif DESC\nLIMIT 2;",
                    targetTab: 'sql'
                },
                {
                    title: '5. Ajouter une ligne avec INSERT INTO ... VALUES ...',
                    desc: 'Pour enregistrer de nouvelles données dans une table, on utilise `INSERT INTO nom_table (col1, col2, ...) VALUES (val1, val2, ...)`. L\'ordre des valeurs doit correspondre à l\'ordre des colonnes listées.',
                    points: [
                        'Les chaînes de caractères restent entre apostrophes (`\'Pierre\'`, `\'2012-12-10\'`).',
                        'Les valeurs numériques s\'écrivent directement (`75`).'
                    ],
                    sql: "-- Ajouter un nouvel achat dans la table Achat\nINSERT INTO Achat (client, tarif, date)\nVALUES ('Pierre', 75, '2012-12-10');",
                    targetTab: 'ddl'
                },
                {
                    title: '6. Modifier ou supprimer des lignes ciblées (UPDATE / DELETE)',
                    desc: '`UPDATE table SET col = nouvelle_valeur WHERE ...` met à jour des lignes existantes. `DELETE FROM table WHERE ...` supprime des lignes.',
                    points: [
                        'Sans `WHERE`, `UPDATE` ou `DELETE` modifie ou supprime toutes les lignes de la table.',
                        'Teste toujours mentalement (ou avec un `SELECT` équivalent) la condition `WHERE`.'
                    ],
                    sql: "-- Supprimer les lignes où Ville vaut 'Nice'\nDELETE FROM Employer\nWHERE Ville = 'Nice';",
                    targetTab: 'ddl'
                }
            ],
            'Intermédiaire': [
                {
                    title: '1. Éliminer les doublons avec DISTINCT',
                    desc: 'Quand une colonne contient plusieurs fois la même valeur (ex. plusieurs employés dans la même ville ou au même âge), `SELECT DISTINCT` n\'affiche chaque valeur qu\'une seule fois.',
                    points: [
                        '`SELECT DISTINCT Age FROM Employer;` liste les âges uniques présents dans la table.',
                        'Utile pour découvrir les catégories existantes avant de filtrer ou regrouper.'
                    ],
                    sql: "-- Lister chaque âge distinct présent dans Employer\nSELECT DISTINCT Age\nFROM Employer;",
                    targetTab: 'sql'
                },
                {
                    title: '2. Valeurs absentes ou renseignées (IS NULL / IS NOT NULL)',
                    desc: 'En SQL, `NULL` signifie « valeur absente / inconnue » (ce n\'est ni `0`, ni une chaîne vide). On ne peut pas écrire `= NULL` : on utilise obligatoirement `IS NULL` ou `IS NOT NULL`.',
                    points: [
                        '`WHERE Age IS NULL` trouve les lignes sans âge renseigné.',
                        '`WHERE Code_postal IS NOT NULL` ne garde que les lignes ayant un code postal.'
                    ],
                    sql: "-- Utilisateurs dont l'Age est inconnu (NULL)\nSELECT Nom, Prenom, Email\nFROM Utilisateur\nWHERE Age IS NULL;",
                    targetTab: 'sql'
                },
                {
                    title: '3. Listes et intervalles (IN, BETWEEN ... AND ..., LIKE)',
                    desc: '`IN (...)` vérifie si une valeur appartient à une liste ; `BETWEEN a AND b` vérifie un intervalle (bornes incluses) ; `LIKE` cherche un motif texte avec `%` (n\'importe quelle suite de caractères).',
                    points: [
                        '`Ville IN (\'Lille\', \'Nice\', \'Marseille\')` est plus lisible qu\'une longue suite de `OR`.',
                        '`Prenom LIKE \'A%x\'` cherche les prénoms commençant par `A` et finissant par `x`.'
                    ],
                    sql: "-- Employés de Lille, Nice ou Marseille avec code postal renseigné\nSELECT Nom, Prenom, Ville, Code_postal\nFROM Employer\nWHERE Ville IN ('Lille', 'Nice', 'Marseille')\n  AND Code_postal IS NOT NULL;",
                    targetTab: 'sql'
                },
                {
                    title: '4. Tri multi-critères (ORDER BY col1 ASC, col2 DESC)',
                    desc: 'Lorsque deux lignes ont la même valeur sur la première colonne de tri, on peut ajouter une deuxième (ou troisième) colonne pour départager les ex æquo.',
                    points: [
                        '`ORDER BY Nom ASC, Prenom DESC` trie d\'abord par `Nom` croissant, puis par `Prenom` décroissant.',
                        'Précise `ASC` ou `DESC` explicitement pour éviter toute ambiguïté.'
                    ],
                    sql: "-- Salaires > 1500 triés par Nom croissant puis Prenom décroissant\nSELECT Nom, Prenom, Salaire\nFROM Employer\nWHERE Salaire > 1500\nORDER BY Nom ASC, Prenom DESC;",
                    targetTab: 'sql'
                },
                {
                    title: '5. Fonctions d\'agrégation (COUNT, SUM, AVG, MIN, MAX)',
                    desc: 'Les fonctions d\'agrégation résument plusieurs lignes en une ou plusieurs valeurs calculées : `COUNT(*)` compte les lignes, `SUM()` additionne, `AVG()` calcule la moyenne, `MIN()` et `MAX()` trouvent le minimum et le maximum.',
                    points: [
                        '`COUNT(DISTINCT Ville)` compte le nombre de villes distinctes.',
                        '`AVG(Salaire)` calcule le salaire moyen.'
                    ],
                    sql: "-- Nombre de villes distinctes dans Employer\nSELECT COUNT(DISTINCT Ville)\nFROM Employer;",
                    targetTab: 'sql'
                },
                {
                    title: '6. Regrouper avec GROUP BY et filtrer les groupes avec HAVING',
                    desc: '`GROUP BY` regroupe les lignes par colonne afin de calculer un agrégat par groupe. `WHERE` filtre les lignes avant le regroupement ; `HAVING` filtre les groupes après le calcul d\'agrégat.',
                    points: [
                        'Ordre logique : `FROM` → `WHERE` → `GROUP BY` → `HAVING` → `SELECT` → `ORDER BY`.',
                        'Utilise `HAVING SUM(tarif) > 40` pour ne garder que les clients dont le total dépasse `40`.'
                    ],
                    sql: "-- Total d'achats par client uniquement si la somme dépasse 40\nSELECT client, SUM(tarif) AS total\nFROM Achat\nGROUP BY client\nHAVING SUM(tarif) > 40\nORDER BY total DESC;",
                    targetTab: 'sql'
                },
                {
                    title: '7. Mise à jour calculée avec UPDATE ... SET ... WHERE ...',
                    desc: 'Dans `UPDATE`, la nouvelle valeur d\'une colonne peut se calculer à partir de sa valeur actuelle (par exemple une hausse de 20 % avec `* 1.2` ou un bonus `+ 100`).',
                    points: [
                        '`SET Salaire = Salaire * 1.2` applique une hausse de 20 % uniquement aux lignes filtrées par `WHERE`.',
                        'Vérifie toujours les critères `AND` / `IS NOT NULL` avant d\'exécuter.'
                    ],
                    sql: "-- Augmenter de 20 % le salaire des employés de Nice de plus de 50 ans\nUPDATE Employer\nSET Salaire = Salaire * 1.2\nWHERE Ville = 'Nice' AND Age > 50;",
                    targetTab: 'ddl'
                }
            ],
            'Expert': [
                {
                    title: '1. Jointures entre tables (Employer & Agence)',
                    desc: 'Dans une base relationnelle, les informations sont réparties dans plusieurs tables liées par des clés (ici `Employer.Ref` et `Agence.Ref`). La jointure permet de croiser les données des deux tables.',
                    points: [
                        'Qualifie les colonnes avec le nom de la table (`Employer.Ref`, `Agence.Ref`) pour éviter toute ambiguïté.',
                        'Combine la jointure avec `WHERE` ou `GROUP BY` pour analyser les données par agence ou région.'
                    ],
                    sql: "-- Région, nom et prénom des employés rattachés à une agence à Lille\nSELECT Region, Nom, Prenom\nFROM Employer, Agence\nWHERE Employer.Ref = Agence.Ref\n  AND Localite = 'Lille';",
                    targetTab: 'sql'
                },
                {
                    title: '2. Jointure avec agrégation et tri par région',
                    desc: 'Associer une jointure (`INNER JOIN ... ON ...` ou jointure par clé) à `GROUP BY` et `ORDER BY` permet de produire des indicateurs consolidés par zone ou par structure.',
                    points: [
                        'Vérifie que chaque colonne non agrégée de `SELECT` est présente dans `GROUP BY`.',
                        'Utilise `ORDER BY Region ASC` pour ordonner la synthèse.'
                    ],
                    sql: "-- Nombre d'employés par région trié par région croissante\nSELECT Region, COUNT(*)\nFROM Employer\nINNER JOIN Agence ON Employer.Ref = Agence.Ref\nGROUP BY Region\nORDER BY Region ASC;",
                    targetTab: 'sql'
                },
                {
                    title: '3. Conditions composées avec parenthèses et filtres combinés',
                    desc: 'Lorsque tu combines `OR` et `AND` avec `BETWEEN` ou `IS NOT NULL`, les parenthèses garantissent l\'ordre d\'évaluation souhaité.',
                    points: [
                        'Les parenthèses autour de `(Ville = \'Nice\' OR Ville = \'Lille\')` évitent qu\'un `AND` ne s\'applique qu\'à une seule ville.',
                        'Pense à tester les cas limites (bornes de `BETWEEN`, valeurs `NULL`).'
                    ],
                    sql: "-- Employés de Nice ou Lille avec salaire entre 1500 et 1900\nSELECT Nom, Prenom, Ville, Salaire\nFROM Employer\nWHERE (Ville = 'Nice' OR Ville = 'Lille')\n  AND Salaire BETWEEN 1500 AND 1900;",
                    targetTab: 'sql'
                },
                {
                    title: '4. LDD : Créer, modifier et supprimer une structure (CREATE, ALTER, DROP)',
                    desc: 'Le langage de définition de données (`CREATE TABLE`, `ALTER TABLE`, `DROP TABLE`) gère la structure des tables, les types (`INT`, `VARCHAR`, `CHAR`, `DATE`, `FLOAT`) et les contraintes (`NOT NULL`, `DEFAULT`, clés).',
                    points: [
                        '`ALTER TABLE ... ADD ...` ajoute une colonne ; `MODIFY` adapte le type ; `DROP` supprime.',
                        'Les opérations de structure et de suppression massive (`DROP`, `DELETE` sans `WHERE`) sont irréversibles.'
                    ],
                    sql: "-- Exemple de modification de colonne sur Utilisateur\nALTER TABLE Utilisateur\nMODIFY Pays CHAR(2);",
                    targetTab: 'ddl'
                },
                {
                    title: '5. LCD (GRANT / REVOKE) & limites du moteur pédagogique',
                    desc: '`GRANT` accorde des droits (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) et `REVOKE` les retire. Garde aussi en tête qu\'IQ Lab utilise un moteur SQL simplifié en mémoire : il ne remplace pas un SGBD complet (comme MySQL) et ne gère pas toute la grammaire SQL avancée.',
                    points: [
                        '`GRANT SELECT, INSERT ON Employer TO Scott;` accorde des droits ciblés.',
                        '`REVOKE INSERT, UPDATE, DELETE ON Employer FROM Public;` retire des droits.',
                        'SQL est un langage déclaratif centré sur les ensembles de données, pas un langage impératif complet.'
                    ],
                    sql: "-- Accorder puis retirer des droits sur Employer\nGRANT SELECT, INSERT ON Employer TO Scott;\nREVOKE INSERT, UPDATE, DELETE ON Employer FROM Public;",
                    targetTab: 'ddl'
                }
            ]
        },
        'CPP': {
            'Débutant': [
                {
                    title: '0. Zéro C++ POO : qu\'est-ce qu\'une classe et un objet ?',
                    desc: 'Une `class` est un modèle (un plan) qui regroupe des données (les attributs) et des fonctions (les méthodes). Un objet est une instance concrète créée à partir de cette classe.',
                    points: [
                        'La définition d\'une classe se termine toujours par un point-virgule `};` après l\'accolade fermante.',
                        '`private` cache les données internes ; `public` expose ce qui peut être utilisé depuis l\'extérieur.'
                    ],
                    sql: "class Capteur {\nprivate:\n    int id;\n    float valeur;\npublic:\n    float getValeur() const { return valeur; }\n};",
                    targetTab: 'code:CPP'
                },
                {
                    title: '1. Constructeur et liste d\'initialisation',
                    desc: 'Le constructeur porte exactement le même nom que la classe et s\'exécute automatiquement lors de la création d\'un objet pour initialiser ses attributs.',
                    points: [
                        'La syntaxe `: id(i), nom(n)` initialise directement les membres.',
                        'Ajoute `const` sur les méthodes de lecture qui ne modifient pas l\'objet.'
                    ],
                    sql: "class Capteur {\nprivate:\n    int id;\n    std::string nom;\npublic:\n    Capteur(int i, std::string n) : id(i), nom(n) {}\n};",
                    targetTab: 'code:CPP'
                },
                {
                    title: '2. Méthodes d\'accès (getters) et modification contrôlée',
                    desc: 'Plutôt que de laisser n\'importe quel code modifier un attribut directement, on passe par des méthodes publiques qui peuvent vérifier la validité de la valeur.',
                    points: [
                        'Un attribut en `private` évite les modifications accidentelles.',
                        'Utilise `void` quand la méthode ne retourne aucune valeur.'
                    ],
                    sql: "class Batterie {\nprivate:\n    float niveau;\npublic:\n    void setNiveau(float v) { if (v >= 0.0f && v <= 100.0f) niveau = v; }\n    float getNiveau() const { return niveau; }\n};",
                    targetTab: 'code:CPP'
                }
            ],
            'Intermédiaire': [
                {
                    title: '1. Héritage public (: public Mere)',
                    desc: 'L\'héritage permet de créer une classe spécialisée à partir d\'une classe existante tout en réutilisant ses attributs et méthodes.',
                    points: [
                        'Appelle le constructeur de la classe mère dans la liste d\'initialisation.',
                        'Les membres `protected` sont accessibles dans la classe mère et ses classes filles.'
                    ],
                    sql: "class CapteurTemp : public Capteur {\nprivate:\n    std::string unite;\npublic:\n    CapteurTemp(int id, std::string u) : Capteur(id, \"DS18B20\"), unite(u) {}\n};",
                    targetTab: 'code:CPP'
                },
                {
                    title: '2. Polymorphisme dynamique (virtual & override)',
                    desc: 'Déclarer une méthode `virtual` permet à une classe fille de fournir sa propre version (`override`), appelée dynamiquement selon le type réel de l\'objet.',
                    points: [
                        'Le mot-clé `override` demande au compilateur de vérifier que la signature correspond bien à la classe mère.',
                        'Prévois un destructeur virtuel (`virtual ~Classe() = default;`) dans une classe de base polymorphique.'
                    ],
                    sql: "class Equipement {\npublic:\n    virtual void lire() const = 0;\n    virtual ~Equipement() = default;\n};",
                    targetTab: 'code:CPP'
                }
            ],
            'Expert': [
                {
                    title: '1. Pointeurs intelligents RAII (std::unique_ptr)',
                    desc: 'Avec `std::unique_ptr` et `std::make_unique`, la propriété d\'un objet alloué dynamiquement est unique et la mémoire est libérée automatiquement à la fin de la portée.',
                    points: [
                        'Évite les fuites de mémoire et les `delete` oubliés.',
                        'Idéal pour gérer des collections d\'objets polymorphiques.'
                    ],
                    sql: "#include <memory>\nauto c = std::make_unique<CapteurTemp>(1, \"°C\");\nc->lire();",
                    targetTab: 'code:CPP'
                }
            ]
        },
        'MICROPYTHON': {
            'Débutant': [
                {
                    title: '0. Zéro MicroPython : contrôler une broche GPIO (Pin)',
                    desc: 'MicroPython exécute du code Python directement sur un microcontrôleur (comme un ESP32 ou un Pico). Le module `machine` permet de piloter les broches d\'entrée/sortie.',
                    points: [
                        '`Pin(2, Pin.OUT)` configure la broche `2` en sortie (ex. pour une LED).',
                        '`.value(1)` met l\'état haut (allumé) et `.value(0)` met l\'état bas (éteint).'
                    ],
                    sql: "from machine import Pin\nimport time\n\nled = Pin(2, Pin.OUT)\nled.value(1)\ntime.sleep(0.5)\nled.value(0)",
                    targetTab: 'code:MICROPYTHON'
                },
                {
                    title: '1. Lire un bouton poussoir avec PULL_UP',
                    desc: 'Une entrée numérique (`Pin.IN`) avec résistance de tirage interne (`Pin.PULL_UP`) évite qu\'une broche flottante capte des parasites lorsqu\'aucun bouton n\'est pressé.',
                    points: [
                        'Avec `Pin.PULL_UP`, la broche lit `1` au repos et `0` à l\'appui.',
                        'Pense à importer `Pin` depuis `machine`.'
                    ],
                    sql: "from machine import Pin\n\nbouton = Pin(14, Pin.IN, Pin.PULL_UP)\netat = bouton.value()\nprint(etat)",
                    targetTab: 'code:MICROPYTHON'
                },
                {
                    title: '2. Lecture analogique (ADC)',
                    desc: 'Un capteur analogique (potentiomètre, capteur de luminosité) envoie une tension variable. Le convertisseur analogique-numérique (`ADC`) la transforme en nombre.',
                    points: [
                        '`ADC(Pin(34))` prépare la lecture analogique sur la broche `34`.',
                        '`.read_u16()` renvoie un entier non signé sur 16 bits (`0` à `65535`).'
                    ],
                    sql: "from machine import Pin, ADC\n\ncapteur = ADC(Pin(34))\nvaleur = capteur.read_u16()\nprint(valeur)",
                    targetTab: 'code:MICROPYTHON'
                }
            ],
            'Intermédiaire': [
                {
                    title: '1. Signal PWM et bus I2C (Scan de capteurs)',
                    desc: '`PWM` génère un signal modulé en largeur d\'impulsion (variateur LED, servomoteur). `I2C` relie plusieurs capteurs sur deux fils (`SCL` et `SDA`).',
                    points: [
                        '`i2c.scan()` retourne la liste des adresses I2C détectées sur le bus.',
                        'Vérifie les broches `scl` et `sda` selon ton montage.'
                    ],
                    sql: "from machine import Pin, I2C\n\ni2c = I2C(0, scl=Pin(22), sda=Pin(21), freq=400000)\nperipheriques = i2c.scan()\nprint(peripheriques)",
                    targetTab: 'code:MICROPYTHON'
                },
                {
                    title: '2. Connexion Wi-Fi STA (network.WLAN)',
                    desc: 'Le module `network` permet de connecter la carte à un réseau Wi-Fi existant en mode station (`STA_IF`) pour envoyer des relevés.',
                    points: [
                        'Active l\'interface avec `wlan.active(True)` avant `wlan.connect(ssid, mdp)`.',
                        'Vérifie `wlan.isconnected()` avant d\'envoyer des données réseau.'
                    ],
                    sql: "import network\n\nwlan = network.WLAN(network.STA_IF)\nwlan.active(True)\nwlan.connect(\"Labo_IoT\", \"secret123\")",
                    targetTab: 'code:MICROPYTHON'
                }
            ],
            'Expert': [
                {
                    title: '1. Interruptions matérielles (IRQ)',
                    desc: 'Au lieu de vérifier un bouton en permanence dans une boucle, une interruption (`irq`) appelle une fonction dès qu\'un front (`IRQ_FALLING` ou `IRQ_RISING`) est détecté.',
                    points: [
                        'Garde le `handler` court et sans opération lente.',
                        'Précise le déclencheur (`trigger=Pin.IRQ_FALLING`).'
                    ],
                    sql: "from machine import Pin\n\ndef sur_appui(p):\n    print(\"Appui détecté\")\n\nbouton = Pin(14, Pin.IN, Pin.PULL_UP)\nbouton.irq(trigger=Pin.IRQ_FALLING, handler=sur_appui)",
                    targetTab: 'code:MICROPYTHON'
                }
            ]
        },
        'PYTHON': {
            'Débutant': [
                {
                    title: '0. Zéro Python : variables, fonctions et indentation',
                    desc: 'En Python, l\'indentation (les espaces en début de ligne) délimite le contenu d\'une fonction, d\'une boucle ou d\'une condition. On définit une fonction avec `def` et on renvoie un résultat avec `return`.',
                    points: [
                        'N\'oublie pas les deux-points `:` à la fin de `def ...:` ou `if ...:`.',
                        'Les `f-strings` (`f"... {variable} ..."`) insèrent facilement des variables dans un texte.'
                    ],
                    sql: "def formater_mesure(capteur: str, val: float) -> str:\n    return f\"{capteur} : {val:.1f} °C\"",
                    targetTab: 'code:PYTHON'
                },
                {
                    title: '1. Listes et filtrage simple',
                    desc: 'Une liste (`[...]`) contient une suite ordonnée d\'éléments. On peut parcourir ses valeurs ou construire une nouvelle liste filtrée.',
                    points: [
                        '`len(liste)` donne le nombre d\'éléments ; `sum(liste)` calcule leur somme.',
                        'Une compréhension de liste `[x for x in liste if x > 20]` filtre en une ligne lisible.'
                    ],
                    sql: "temperatures = [18.5, 22.0, 26.4, 19.8]\nalertes = [t for t in temperatures if t > 25]\nprint(alertes)",
                    targetTab: 'code:PYTHON'
                },
                {
                    title: '2. Dictionnaires clé / valeur',
                    desc: 'Un dictionnaire (`{ "cle": valeur }`) associe chaque clé à une valeur, ce qui est très pratique pour représenter un enregistrement ou une charge utile JSON.',
                    points: [
                        '`.get("cle", valeur_par_defaut)` évite une erreur si la clé est absente.'
                    ],
                    sql: "mesure = {\"capteur\": \"DHT22\", \"val\": 21.4}\nprint(mesure.get(\"capteur\", \"Inconnu\"))",
                    targetTab: 'code:PYTHON'
                }
            ],
            'Intermédiaire': [
                {
                    title: '1. Compréhensions de listes et traitement de séries',
                    desc: 'Les compréhensions de listes permettent de transformer et filtrer des données de manière concise tout en conservant une lecture claire.',
                    points: [
                        'Syntaxe : `[expression for element in iterable if condition]`.',
                        'Évite les boucles répétitives quand une expression simple suffit.'
                    ],
                    sql: "valeurs = [18.5, 26.2, 21.0, 29.8]\nalertes = [v for v in valeurs if v > 25.0]",
                    targetTab: 'code:PYTHON'
                },
                {
                    title: '2. Lire et écrire du JSON avec `with open(...)`',
                    desc: 'Le gestionnaire de contexte `with open(..., encoding="utf-8")` ouvre un fichier et le referme automatiquement à la fin du bloc, même en cas d\'erreur.',
                    points: [
                        '`json.dump(donnees, f)` écrit un objet Python au format JSON.',
                        '`json.load(f)` relit un fichier JSON vers un dictionnaire ou une liste.'
                    ],
                    sql: "import json\n\ndef sauvegarder_json(chemin, donnees):\n    with open(chemin, \"w\", encoding=\"utf-8\") as f:\n        json.dump(donnees, f)",
                    targetTab: 'code:PYTHON'
                }
            ],
            'Expert': [
                {
                    title: '1. Gestion des exceptions (`try / except`)',
                    desc: 'Intercepter une exception précise (comme `ZeroDivisionError` ou `ValueError`) permet à un programme de gérer un cas limite proprement plutôt que de s\'arrêter brutalement.',
                    points: [
                        'Place le code sensible dans `try:` et la récupération dans `except TypeErreur:`.',
                        'Évite les `except:` génériques qui masqueraient de vrais bugs.'
                    ],
                    sql: "def moyenne_securisee(liste):\n    try:\n        return sum(liste) / len(liste)\n    except ZeroDivisionError:\n        return 0.0",
                    targetTab: 'code:PYTHON'
                }
            ]
        },
        'WEB': {
            'Débutant': [
                {
                    title: '0. Zéro Web : rôles respectifs de HTML, CSS et JavaScript',
                    desc: 'Sur une page web, HTML structure le contenu (titres, formulaires, boutons), CSS gère la mise en forme et la disposition, et JavaScript ajoute l\'interactivité dans le navigateur.',
                    points: [
                        'Chaque balise ouvrante `<form>` a sa balise fermante `</form>`.',
                        'Ajoute `type="submit"` sur un bouton qui valide un formulaire.'
                    ],
                    sql: "<form id=\"formAjout\">\n  <input type=\"text\" name=\"capteur\" required>\n  <button type=\"submit\">Ajouter</button>\n</form>",
                    targetTab: 'code:WEB'
                },
                {
                    title: '1. Mise en page Flexbox et CSS Grid',
                    desc: '`display: grid` organise les éléments en lignes et colonnes ; `gap` ajoute un espacement régulier entre les cartes.',
                    points: [
                        '`grid-template-columns` adapte la grille à la largeur disponible.'
                    ],
                    sql: ".grille-cartes {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));\n  gap: 16px;\n}",
                    targetTab: 'code:WEB'
                }
            ],
            'Intermédiaire': [
                {
                    title: '1. Sélectionner un élément et réagir à un clic en JS',
                    desc: '`document.querySelector("#id")` cible un élément de la page, et `addEventListener("click", ...)` déclenche une action lorsque l\'utilisateur clique.',
                    points: [
                        'Utilise `.textContent` pour écrire du texte en toute sécurité (sans risque XSS).'
                    ],
                    sql: "const btn = document.querySelector('#btnRefresh');\nbtn.addEventListener('click', () => {\n  document.querySelector('#affichage').textContent = 'OK';\n});",
                    targetTab: 'code:WEB'
                }
            ],
            'Expert': [
                {
                    title: '1. Requêtes asynchrones avec `fetch` (`async / await`)',
                    desc: '`fetch()` récupère des données depuis une URL sans recharger la page. Vérifier `res.ok` permet de détecter une réponse HTTP en erreur avant de lire le JSON.',
                    points: [
                        '`async` marque la fonction comme asynchrone ; `await` attend la résolution de la promesse.'
                    ],
                    sql: "async function getMesures() {\n  const res = await fetch('/api/mesures');\n  if (!res.ok) throw new Error('HTTP error');\n  return await res.json();\n}",
                    targetTab: 'code:WEB'
                }
            ]
        },
        'PHPAJAX': {
            'Débutant': [
                {
                    title: '0. Zéro PHP : lire une donnée et éviter la faille XSS',
                    desc: 'Le code PHP s\'exécute côté serveur avant d\'envoyer la réponse au navigateur. `$_GET` et `$_POST` récupèrent les paramètres envoyés par l\'utilisateur.',
                    points: [
                        'Toujours passer les données affichées dans le HTML par `htmlspecialchars(..., ENT_QUOTES, \'UTF-8\')`.',
                        'L\'opérateur `?? \'\'` fournit une valeur par défaut si le paramètre n\'est pas défini.'
                    ],
                    sql: "<?php\n$lieu = $_GET['lieu'] ?? '';\necho htmlspecialchars($lieu, ENT_QUOTES, 'UTF-8');",
                    targetTab: 'code:PHPAJAX'
                }
            ],
            'Intermédiaire': [
                {
                    title: '1. Requêtes préparées PDO contre l\'injection SQL',
                    desc: 'Avec PDO, on sépare la requête SQL (`prepare`) de ses paramètres (`execute`). Les valeurs saisies par l\'utilisateur ne sont jamais collées directement dans la chaîne SQL.',
                    points: [
                        'Utilise des paramètres nommés comme `:id` ou des marqueurs `?`.',
                        'Protège efficacement contre les injections SQL.'
                    ],
                    sql: "<?php\n$stmt = $pdo->prepare('SELECT * FROM Employer WHERE Id = :id');\n$stmt->execute(['id' => $_GET['id']]);\n$rows = $stmt->fetchAll();",
                    targetTab: 'code:PHPAJAX'
                },
                {
                    title: '2. Répondre en JSON pour une requête AJAX',
                    desc: 'Lorsqu\'un script PHP sert de point d\'entrée AJAX, il indique le type `application/json` dans l\'en-tête HTTP puis encode un tableau avec `json_encode()`.',
                    points: [
                        'Envoie `header(\'Content-Type: application/json\');` avant d\'afficher le JSON.'
                    ],
                    sql: "<?php\nheader('Content-Type: application/json');\necho json_encode(['ok' => true]);",
                    targetTab: 'code:PHPAJAX'
                }
            ],
            'Expert': [
                {
                    title: '1. Envoi JSON depuis le navigateur vers PHP (`fetch` + `php://input`)',
                    desc: 'Quand JavaScript envoie du JSON en `POST`, PHP peut lire le corps brut via `file_get_contents(\'php://input\')` et le décoder avec `json_decode(..., true)`.',
                    points: [
                        'Définis `Content-Type: application/json` côté client `fetch()`.'
                    ],
                    sql: "fetch('api_capteur.php', {\n  method: 'POST',\n  headers: { 'Content-Type': 'application/json' },\n  body: JSON.stringify({ client: 'Pierre', tarif: 75 })\n}).then(r => r.json());",
                    targetTab: 'code:PHPAJAX'
                }
            ]
        },
        'FLASK': {
            'Débutant': [
                {
                    title: '0. Zéro Flask : créer une route et rendre un template',
                    desc: 'Flask est un micro-framework web en Python. Le décorateur `@app.route(...)` relie une adresse URL à une fonction Python.',
                    points: [
                        '`render_template(\'page.html\', ...)` génère une page HTML à partir d\'un modèle.',
                        'Passe les variables nommées directement à `render_template`.'
                    ],
                    sql: "from flask import Flask, render_template\napp = Flask(__name__)\n\n@app.route('/employes')\ndef afficher_employes():\n    return render_template('employes.html', liste=employes)",
                    targetTab: 'code:FLASK'
                },
                {
                    title: '1. Afficher des variables et boucler avec Jinja2',
                    desc: 'Dans un template Jinja2, `{{ ... }}` affiche une valeur et `{% for ... %}` ... `{% endfor %}` répète un bloc HTML pour chaque élément.',
                    points: [
                        'Jinja2 échappe automatiquement le contenu de `{{ ... }}` pour limiter les failles XSS.'
                    ],
                    sql: "<ul>\n{% for emp in employes %}\n  <li>{{ emp.Nom }}</li>\n{% endfor %}\n</ul>",
                    targetTab: 'code:FLASK'
                }
            ],
            'Intermédiaire': [
                {
                    title: '1. Héritage de templates Jinja2 (`extends` & `block`)',
                    desc: 'Au lieu de répéter l\'en-tête et le menu dans chaque fichier HTML, un template enfant étend un gabarit commun (`base.html`) et redéfinit ses blocs.',
                    points: [
                        'Utilise `{% extends \'base.html\' %}` en haut du template enfant.'
                    ],
                    sql: "{% extends 'base.html' %}\n{% block content %}\n  <h1>Liste des employés</h1>\n{% endblock %}",
                    targetTab: 'code:FLASK'
                }
            ],
            'Expert': [
                {
                    title: '1. Route API POST recevant et renvoyant du JSON',
                    desc: 'Une route Flask acceptant `methods=[\'POST\']` peut lire un corps JSON via `request.get_json()` et renvoyer une réponse structurée avec `jsonify(...)` et un code HTTP (comme `201`).',
                    points: [
                        'Importe `jsonify` et `request` depuis `flask`.'
                    ],
                    sql: "@app.route('/api/achat', methods=['POST'])\ndef creer_achat():\n    data = request.get_json()\n    return jsonify({'recu': data}), 201",
                    targetTab: 'code:FLASK'
                }
            ]
        }
    };

    let currentCourseDomain = 'ALL';
    let currentCourseLevel = 'Débutant';

    function renderCourses(level = currentCourseLevel, domain = currentCourseDomain) {
        currentCourseLevel = level;
        currentCourseDomain = domain;
        if ($('courseLvlSel')) $('courseLvlSel').value = level;
        if ($('courseDomainSel')) $('courseDomainSel').value = domain;
        if ($('courseTopDomSel')) $('courseTopDomSel').value = domain;
        document.querySelectorAll('.lvl-btn').forEach(b => b.classList.toggle('active', b.dataset.clvl === level));

        const box = $('courseCardsBox');
        if (!box) return;
        box.replaceChildren();

        const domainsToShow = domain === 'ALL' ? Object.keys(COURSES) : [domain];

        domainsToShow.forEach(domKey => {
            const list = COURSES[domKey]?.[level] || [];
            if (!list.length) return;

            const section = document.createElement('section');
            section.style.marginBottom = '24px';

            const titleRow = document.createElement('div');
            titleRow.className = 'flex-bt';
            titleRow.style.marginBottom = '10px';
            const h2 = document.createElement('h3');
            h2.style.cssText = 'font-size:1rem;color:var(--sky);margin:0;';
            h2.textContent = `${DOMAIN_LABELS[domKey] || domKey} — ${level}`;
            titleRow.appendChild(h2);
            section.appendChild(titleRow);

            const grid = document.createElement('div');
            grid.className = 'course-grid';

            list.forEach(lesson => {
                const card = document.createElement('article');
                card.className = 'lesson-card';
                const head = document.createElement('div');
                head.className = 'flex-bt';
                const h3 = document.createElement('strong');
                h3.style.cssText = 'font-size:.94rem;color:var(--sky);';
                h3.textContent = lesson.title;
                const tag = document.createElement('span');
                tag.className = level === 'Débutant' ? 'pill ai' : (level === 'Intermédiaire' ? 'pill warn' : 'pill');
                tag.textContent = level;
                head.append(h3, tag);

                const desc = document.createElement('p');
                desc.style.fontSize = '.85rem';
                renderRichText(desc, lesson.desc);
                card.append(head, desc);

                lesson.points.forEach(pt => {
                    const p = document.createElement('div');
                    p.className = 'lesson-point';
                    renderRichText(p, pt);
                    card.appendChild(p);
                });

                const pre = document.createElement('pre');
                pre.className = 'sol-pre mono';
                renderHighlightedSQL(pre, lesson.sql);
                card.appendChild(pre);

                const actRow = document.createElement('div');
                actRow.className = 'flex-bt';
                actRow.style.marginTop = 'auto';
                const tryBtn = document.createElement('button');
                tryBtn.type = 'button';
                tryBtn.className = 'btn btn-primary';
                const isCode = lesson.targetTab.startsWith('code:');
                tryBtn.textContent = isCode ? '💻 Tester dans l\'atelier Code' : (lesson.targetTab === 'ddl' ? '🛠️ Tester dans l\'atelier DDL' : '⚡ Tester dans l\'éditeur SQL');
                tryBtn.onclick = () => {
                    if (isCode) {
                        const d = lesson.targetTab.split(':')[1];
                        openCodeDomain(d);
                        if ($('codeEditor')) { $('codeEditor').value = lesson.sql; $('codeEditor').focus(); }
                    } else if (lesson.targetTab === 'ddl') {
                        switchTab('ddl');
                        if ($('ddlEditor')) { $('ddlEditor').value = lesson.sql; $('ddlEditor').focus(); }
                    } else {
                        switchTab('sql');
                        if ($('editor')) { $('editor').value = lesson.sql; $('editor').focus(); }
                    }
                };
                actRow.appendChild(tryBtn);
                card.appendChild(actRow);
                grid.appendChild(card);
            });

            section.appendChild(grid);
            box.appendChild(section);
        });
    }

    /* =====================================================================
       3. ATELIER CODE MULTI-DOMAINES (C++, MICROPYTHON, PYTHON, WEB, PHP, FLASK)
       ===================================================================== */
    const pick = (a) => a[Math.floor(Math.random() * a.length)];

    const CODE_DOMAINS = {
        CPP: {
            label: '⚙️ C++ POO',
            placeholder: 'class Capteur {\nprivate:\n  ...\npublic:\n  ...\n};',
            keywords: ['class', 'private:', 'public:', 'protected:', 'virtual', 'override', 'const', 'std::string', 'void', 'int', 'float', 'return', 'std::unique_ptr'],
            refTitle: '⚙️ Mémo C++ Orienté Objet',
            refBlocks: [
                { title: 'Encapsulation & Constructeur', code: 'class Capteur {\nprivate:\n    int id;\npublic:\n    Capteur(int i) : id(i) {}\n    int getId() const { return id; }\n};' },
                { title: 'Héritage & Polymorphisme', code: 'class Sonde : public Capteur {\npublic:\n    void lire() override { /* ... */ }\n};' }
            ],
            templates: [
                () => {
                    const cls = pick(['Capteur', 'Moteur', 'Batterie']), attr = pick(['tension', 'niveau', 'temperature']);
                    return {
                        diff: 'Débutant',
                        prompt: `Déclare une classe C++ \`${cls}\` avec un attribut privé \`float ${attr};\` et un getter public \`float get_${attr}() const\` qui retourne \`${attr}\`.`,
                        hint: `Utilise \`class ${cls} { private: float ${attr}; public: float get_${attr}() const { return ${attr}; } };\`.`,
                        solution: `class ${cls} {\nprivate:\n    float ${attr};\npublic:\n    float get_${attr}() const {\n        return ${attr};\n    }\n};`,
                        rules: [/class\s+/, new RegExp(`\\b${cls}\\b`), /private\s*:/, new RegExp(`float\\s+${attr}\\s*;`), /public\s*:/, new RegExp(`get_${attr}\\s*\\(`), /return\s+/]
                    };
                },
                () => ({
                    diff: 'Intermédiaire',
                    prompt: 'Crée une classe fille `CapteurI2C` héritant publiquement de `Capteur` (`: public Capteur`) et redéfinissant la méthode virtuelle `void lire() override`.',
                    hint: 'Syntaxe : `class CapteurI2C : public Capteur { public: void lire() override { ... } };`.',
                    solution: 'class CapteurI2C : public Capteur {\npublic:\n    void lire() override {\n        // lecture I2C\n    }\n};',
                    rules: [/class\s+CapteurI2C\s*:\s*public\s+Capteur/, /public\s*:/, /void\s+lire\s*\(\s*\)\s*(?:const\s*)?override/]
                }),
                () => ({
                    diff: 'Expert',
                    prompt: 'Déclare une classe abstraite `Actionneur` contenant une méthode virtuelle pure `virtual void activer() = 0;` et un destructeur virtuel `virtual ~Actionneur() = default;`.',
                    hint: 'Une méthode virtuelle pure se termine par `= 0;` dans la déclaration de la classe.',
                    solution: 'class Actionneur {\npublic:\n    virtual void activer() = 0;\n    virtual ~Actionneur() = default;\n};',
                    rules: [/class\s+Actionneur/, /virtual\s+void\s+activer\s*\(\s*\)\s*=\s*0\s*;/, /virtual\s+~Actionneur\s*\(\s*\)/]
                })
            ]
        },
        MICROPYTHON: {
            label: '🔌 MicroPython',
            placeholder: 'from machine import Pin\n...',
            keywords: ['from machine import', 'Pin(', 'Pin.OUT', 'Pin.IN', 'Pin.PULL_UP', 'ADC(', 'PWM(', 'I2C(', 'import time', 'time.sleep(', '.value(', '.read_u16()', '.irq('],
            refTitle: '🔌 Mémo MicroPython (ESP32)',
            refBlocks: [
                { title: 'GPIO & Analogique (ADC)', code: 'from machine import Pin, ADC\nled = Pin(2, Pin.OUT)\nadc = ADC(Pin(34))\nval = adc.read_u16()' },
                { title: 'Bus I2C & Réseau', code: 'from machine import Pin, I2C\ni2c = I2C(0, scl=Pin(22), sda=Pin(21))\nprint(i2c.scan())' }
            ],
            templates: [
                () => {
                    const broche = pick([2, 4, 5, 13]);
                    return {
                        diff: 'Débutant',
                        prompt: `En MicroPython, importe \`Pin\` depuis \`machine\`, configure la broche \`${broche}\` en sortie (\`Pin.OUT\`) dans une variable \`led\`, puis allume-la avec \`.value(1)\`.`,
                        hint: `Écris \`from machine import Pin\`, puis \`led = Pin(${broche}, Pin.OUT)\` et \`led.value(1)\`.`,
                        solution: `from machine import Pin\n\nled = Pin(${broche}, Pin.OUT)\nled.value(1)`,
                        rules: [/from\s+machine\s+import\s+.*Pin/, new RegExp(`Pin\\s*\\(\\s*${broche}\\s*,\\s*Pin\\.OUT\\s*\\)`), /\.value\s*\(\s*1\s*\)|\.on\s*\(\s*\)/]
                    };
                },
                () => ({
                    diff: 'Intermédiaire',
                    prompt: 'Initialise un bus `I2C(0, scl=Pin(22), sda=Pin(21))` (importés depuis `machine`) et affiche la liste des périphériques détectés avec `i2c.scan()`.',
                    hint: 'Importe `Pin, I2C` depuis `machine`, crée `i2c = I2C(0, scl=Pin(22), sda=Pin(21))` puis appelle `i2c.scan()`.',
                    solution: 'from machine import Pin, I2C\n\ni2c = I2C(0, scl=Pin(22), sda=Pin(21))\nprint(i2c.scan())',
                    rules: [/from\s+machine\s+import\s+.*I2C/, /I2C\s*\(/, /scl\s*=\s*Pin\s*\(\s*22\s*\)/, /sda\s*=\s*Pin\s*\(\s*21\s*\)/, /\.scan\s*\(\s*\)/]
                }),
                () => ({
                    diff: 'Expert',
                    prompt: 'Configure un bouton sur la broche `14` en entrée avec résistance de tirage (`Pin.IN, Pin.PULL_UP`) et attache une interruption `irq` déclenchée sur front descendant (`Pin.IRQ_FALLING`).',
                    hint: 'Utilise `btn = Pin(14, Pin.IN, Pin.PULL_UP)` puis `btn.irq(trigger=Pin.IRQ_FALLING, handler=...)`.',
                    solution: 'from machine import Pin\n\ndef alerte(pin):\n    print("Appui détecté")\n\nbtn = Pin(14, Pin.IN, Pin.PULL_UP)\nbtn.irq(trigger=Pin.IRQ_FALLING, handler=alerte)',
                    rules: [/Pin\s*\(\s*14\s*,\s*Pin\.IN\s*,\s*Pin\.PULL_UP\s*\)/, /\.irq\s*\(/, /Pin\.IRQ_FALLING/]
                })
            ]
        },
        PYTHON: {
            label: '🐍 Python',
            placeholder: 'def traiter_donnees(mesures):\n    ...',
            keywords: ['def ', 'return ', 'for ', 'in ', 'if ', 'else:', 'try:', 'except ', 'with open(', 'import json', 'len(', 'sum(', 'f"'],
            refTitle: '🐍 Mémo Python 3',
            refBlocks: [
                { title: 'Compréhension & Agrégation', code: 'seuil = 25.0\nhautes = [v for v in mesures if v > seuil]\nmoy = sum(mesures) / len(mesures)' },
                { title: 'Fichier JSON sécurisé', code: 'import json\nwith open("data.json", "r", encoding="utf-8") as f:\n    cfg = json.load(f)' }
            ],
            templates: [
                () => {
                    const seuil = pick([20, 25, 30]);
                    return {
                        diff: 'Débutant',
                        prompt: `Écris une fonction Python \`filtrer_alertes(valeurs)\` qui retourne uniquement les valeurs strictement supérieures à \`${seuil}\` (avec une compréhension de liste ou une boucle \`for\`).`,
                        hint: `Tu peux écrire : \`def filtrer_alertes(valeurs): return [v for v in valeurs if v > ${seuil}]\`.`,
                        solution: `def filtrer_alertes(valeurs):\n    return [v for v in valeurs if v > ${seuil}]`,
                        rules: [/def\s+filtrer_alertes\s*\(\s*valeurs\s*\)\s*:/, /return\s+/, new RegExp(`>\\s*${seuil}`)]
                    };
                },
                () => ({
                    diff: 'Intermédiaire',
                    prompt: 'Écris une fonction `sauvegarder_json(chemin, donnees)` qui importe `json` et écrit `donnees` dans le fichier `chemin` avec `with open(..., "w")` et `json.dump(...)`.',
                    hint: 'Utilise `with open(chemin, "w", encoding="utf-8") as f: json.dump(donnees, f)`.',
                    solution: 'import json\n\ndef sauvegarder_json(chemin, donnees):\n    with open(chemin, "w", encoding="utf-8") as f:\n        json.dump(donnees, f)',
                    rules: [/import\s+json/, /def\s+sauvegarder_json\s*\(/, /with\s+open\s*\(/, /json\.dump\s*\(/]
                }),
                () => ({
                    diff: 'Expert',
                    prompt: 'Écris une fonction `moyenne_securisee(liste)` qui renvoie `sum(liste) / len(liste)` dans un bloc `try:` et retourne `0.0` dans `except ZeroDivisionError:`.',
                    hint: 'Encadre le calcul dans `try:` et intercepte `ZeroDivisionError` pour éviter le plantage sur liste vide.',
                    solution: 'def moyenne_securisee(liste):\n    try:\n        return sum(liste) / len(liste)\n    except ZeroDivisionError:\n        return 0.0',
                    rules: [/def\s+moyenne_securisee\s*\(/, /try\s*:/, /sum\s*\(/, /len\s*\(/, /except\s+ZeroDivisionError\s*:/, /return\s+0(?:\.0)?/]
                })
            ]
        },
        WEB: {
            label: '🌐 HTML / CSS / JS',
            placeholder: '<!-- HTML, CSS ou JavaScript -->',
            keywords: ['<form>', '<input', '<button', 'display: flex;', 'display: grid;', 'document.querySelector(', 'addEventListener(', 'textContent', 'async function', 'await fetch('],
            refTitle: '🌐 Mémo Front-End (HTML/CSS/JS)',
            refBlocks: [
                { title: 'DOM Sécurisé (sans innerHTML)', code: "const el = document.querySelector('#statut');\nel.textContent = 'Capteur actif';" },
                { title: 'Requête Fetch asynchrone', code: "const r = await fetch('/api/capteurs');\nconst json = await r.json();" }
            ],
            templates: [
                () => ({
                    diff: 'Débutant',
                    prompt: 'Écris en HTML5 un formulaire `<form id="formAjout">` contenant un `<input type="text" name="capteur" required>` et un bouton `<button type="submit">Ajouter</button>`.',
                    hint: 'Structure : `<form id="formAjout"><input type="text" name="capteur" required><button type="submit">Ajouter</button></form>`.',
                    solution: '<form id="formAjout">\n  <input type="text" name="capteur" required>\n  <button type="submit">Ajouter</button>\n</form>',
                    rules: [/<form[^>]*id=["']formAjout["'][^>]*>/i, /<input[^>]*name=["']capteur["'][^>]*>/i, /<button[^>]*type=["']submit["'][^>]*>/i, /<\/form>/i]
                }),
                () => ({
                    diff: 'Intermédiaire',
                    prompt: 'En JavaScript, sélectionne l\'élément `#btnRefresh` avec `document.querySelector`, ajoute un écouteur `click` et modifie `#affichage` via `.textContent = "OK"`.',
                    hint: 'Utilise `document.querySelector(\'#btnRefresh\').addEventListener(\'click\', () => { ... })`.',
                    solution: "const btn = document.querySelector('#btnRefresh');\nbtn.addEventListener('click', () => {\n  document.querySelector('#affichage').textContent = 'OK';\n});",
                    rules: [/querySelector\s*\(\s*['"]#btnRefresh['"]\s*\)/, /addEventListener\s*\(\s*['"]click['"]/, /\.textContent\s*=\s*['"]OK['"]/]
                }),
                () => ({
                    diff: 'Expert',
                    prompt: 'Écris une fonction JavaScript `async function getMesures()` qui appelle `await fetch(\'/api/mesures\')`, vérifie `if (!res.ok)` et retourne `await res.json()`.',
                    hint: 'N\'oublie pas `async` devant `function` et `await` devant `fetch(...)` et `res.json()`.',
                    solution: "async function getMesures() {\n  const res = await fetch('/api/mesures');\n  if (!res.ok) throw new Error('HTTP error');\n  return await res.json();\n}",
                    rules: [/async\s+function\s+getMesures\s*\(\s*\)/, /await\s+fetch\s*\(\s*['"]\/api\/mesures['"]\s*\)/, /\.ok/, /\.json\s*\(\s*\)/]
                })
            ]
        },
        PHPAJAX: {
            label: '🐘 PHP / AJAX',
            placeholder: '<?php\n...',
            keywords: ['<?php', '$_GET[', '$_POST[', 'htmlspecialchars(', '$pdo->prepare(', '->execute([', '->fetchAll()', "header('Content-Type: application/json');", 'json_encode(', 'fetch('],
            refTitle: '🐘 Mémo PHP 8 & AJAX',
            refBlocks: [
                { title: 'PDO Requête Préparée', code: "$stmt = $pdo->prepare('SELECT * FROM Employer WHERE Id = :id');\n$stmt->execute(['id' => $id]);\n$res = $stmt->fetchAll();" },
                { title: 'Réponse JSON pour AJAX', code: "header('Content-Type: application/json');\necho json_encode($res);" }
            ],
            templates: [
                () => ({
                    diff: 'Débutant',
                    prompt: 'En PHP, récupère le paramètre `$_GET[\'lieu\']` (avec `?? \'\'`) et affiche-le en toute sécurité contre les failles XSS avec `echo htmlspecialchars(...)`.',
                    hint: 'Écris `<?php $lieu = $_GET[\'lieu\'] ?? \'\'; echo htmlspecialchars($lieu, ENT_QUOTES, \'UTF-8\');`.',
                    solution: "<?php\n$lieu = $_GET['lieu'] ?? '';\necho htmlspecialchars($lieu, ENT_QUOTES, 'UTF-8');",
                    rules: [/<\?php/, /\$_GET\s*\[\s*['"]lieu['"]\s*\]/, /htmlspecialchars\s*\(/, /echo\s+/]
                }),
                () => ({
                    diff: 'Intermédiaire',
                    prompt: 'Avec PDO (`$pdo`), prépare et exécute une requête sélectionnant toutes les lignes de `Achat` où `id = :id` avec le paramètre `$_GET[\'id\']`.',
                    hint: 'Utilise `$stmt = $pdo->prepare(\'SELECT * FROM Achat WHERE id = :id\'); $stmt->execute([\'id\' => $_GET[\'id\']]);`.',
                    solution: "<?php\n$stmt = $pdo->prepare('SELECT * FROM Achat WHERE id = :id');\n$stmt->execute(['id' => $_GET['id']]);\n$rows = $stmt->fetchAll();",
                    rules: [/->prepare\s*\(/, /SELECT\s+\*\s+FROM\s+Achat\s+WHERE\s+id\s*=\s*(?::id|\?)/i, /->execute\s*\(/]
                }),
                () => ({
                    diff: 'Expert',
                    prompt: 'Écris un script PHP d\'API AJAX qui définit l\'en-tête `header(\'Content-Type: application/json\');` et renvoie en JSON (`echo json_encode(...)`) un tableau associatif contenant `\'ok\' => true`.',
                    hint: 'Utilise `header(\'Content-Type: application/json\'); echo json_encode([\'ok\' => true]);`.',
                    solution: "<?php\nheader('Content-Type: application/json');\necho json_encode(['ok' => true]);",
                    rules: [/header\s*\(\s*['"]Content-Type:\s*application\/json/i, /echo\s+json_encode\s*\(/, /['"]ok['"]\s*=>\s*true/i]
                })
            ]
        },
        FLASK: {
            label: '🌶️ Flask / Jinja2',
            placeholder: '@app.route("/...")\ndef vue():\n    ...',
            keywords: ['from flask import', '@app.route(', 'render_template(', 'jsonify(', 'request.form', 'request.get_json()', "methods=['GET', 'POST']", '{{ ', '{% for ', '{% endfor %}', '{% if ', '{% endif %}'],
            refTitle: '🌶️ Mémo Flask & Templates Jinja2',
            refBlocks: [
                { title: 'Route Flask + Template', code: "@app.route('/dashboard')\ndef dash():\n    return render_template('dash.html', titre='SQL Lab')" },
                { title: 'Boucle & Condition Jinja2', code: "{% for a in achats %}\n  <li>{{ a.client }} : {{ a.tarif }}</li>\n{% endfor %}" }
            ],
            templates: [
                () => ({
                    diff: 'Débutant',
                    prompt: 'Écris une route Flask `@app.route(\'/employes\')` qui appelle `render_template(\'employes.html\', liste=employes)`.',
                    hint: 'Décore la fonction avec `@app.route(\'/employes\')` et retourne `render_template(\'employes.html\', liste=employes)`.',
                    solution: "@app.route('/employes')\ndef afficher_employes():\n    return render_template('employes.html', liste=employes)",
                    rules: [/@app\.route\s*\(\s*['"]\/employes['"]\s*\)/, /def\s+\w+\s*\(\s*\)\s*:/, /return\s+render_template\s*\(\s*['"]employes\.html['"]/]
                }),
                () => ({
                    diff: 'Intermédiaire',
                    prompt: 'Écris un extrait de template Jinja2 qui parcourt `employes` (`{% for e in employes %}`) et affiche `{{ e.Nom }}` dans une balise `<li>`, suivi de `{% endfor %}`.',
                    hint: 'Syntaxe Jinja2 : `{% for e in employes %}<li>{{ e.Nom }}</li>{% endfor %}`.',
                    solution: "<ul>\n{% for e in employes %}\n  <li>{{ e.Nom }}</li>\n{% endfor %}\n</ul>",
                    rules: [/\{%\s*for\s+e\s+in\s+employes\s*%\}/, /\{\{\s*e\.Nom\s*\}\}/, /\{%\s*endfor\s*%\}/]
                }),
                () => ({
                    diff: 'Expert',
                    prompt: 'Crée une route API Flask `@app.route(\'/api/achat\', methods=[\'POST\'])` qui lit `data = request.get_json()` et retourne `jsonify({\'recu\': data}), 201`.',
                    hint: 'Pense à `methods=[\'POST\']`, `request.get_json()` et `return jsonify(...), 201`.',
                    solution: "@app.route('/api/achat', methods=['POST'])\ndef creer_achat():\n    data = request.get_json()\n    return jsonify({'recu': data}), 201",
                    rules: [/@app\.route\s*\(\s*['"]\/api\/achat['"]\s*,\s*methods\s*=\s*\[\s*['"]POST['"]\s*\]\s*\)/, /request\.get_json\s*\(\s*\)/, /return\s+jsonify\s*\(/, /201/]
                })
            ]
        }
    };

    let activeCodeDomain = 'CPP';
    let curCodeEx = null;
    let codeSolved = false;
    let lastCodePrompt = '';

    function renderCodeReference(domKey) {
        const cfg = CODE_DOMAINS[domKey];
        if (!cfg) return;
        if ($('codeRefTitle')) $('codeRefTitle').textContent = cfg.refTitle;
        if ($('codeRefTag')) $('codeRefTag').textContent = cfg.label;
        const body = $('codeRefBody');
        if (!body) return;
        body.replaceChildren();
        cfg.refBlocks.forEach(blk => {
            const card = document.createElement('div');
            card.className = 'tbl-card c-cap';
            const t = document.createElement('strong');
            t.style.cssText = 'display:block;font-size:.82rem;margin-bottom:6px;color:var(--sky);';
            t.textContent = blk.title;
            const pre = document.createElement('pre');
            pre.className = 'sol-pre mono';
            pre.style.marginTop = '0';
            renderHighlightedSQL(pre, blk.code);
            card.append(t, pre);
            body.appendChild(card);
        });
    }

    async function requestHybridAI(payload) {
        const response = await fetch(`${AI_API_BASE}/api/generate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.exercise) {
            const details = Array.isArray(data.details) ? data.details.join(' | ') : '';
            throw new Error([data.error, details].filter(Boolean).join(' — ') || `API IQ Lab HTTP ${response.status}`);
        }
        return { ...data.exercise, engine: data.provider === 'gemini' ? 'Gemini IA' : 'Cloudflare IA' };
    }

    async function checkAIHealth() {
        const status = $('apiStatus');
        if (status) status.textContent = 'Vérification de la connexion…';
        try {
            const response = await fetch(`${AI_API_BASE}/api/health`, { cache: 'no-store' });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const data = await response.json();
            aiHealth = { checked: true, gemini: Boolean(data.providers?.gemini), cloudflare: Boolean(data.providers?.cloudflare) };
            if (status) status.textContent = aiHealth.gemini && aiHealth.cloudflare
                ? 'Worker joignable : Gemini et Cloudflare AI sont configurés.'
                : aiHealth.gemini ? 'Worker joignable : Gemini est configuré, Cloudflare AI en secours non confirmé.'
                : aiHealth.cloudflare ? 'Worker joignable : Cloudflare AI est configuré, Gemini ne l’est pas.'
                : 'Worker joignable, mais aucun fournisseur IA n’est configuré.';
        } catch (_) {
            aiHealth = { checked: true, gemini: false, cloudflare: false };
            if (status) status.textContent = 'Worker inaccessible. Les exercices locaux restent disponibles.';
        }
        updateHeader();
        return aiHealth;
    }

    async function fetchGeminiCodeExercise(domKey, diff) {
        const parsed = await requestHybridAI({ type: 'code', domain: domKey, diff });
        if (!parsed.prompt || !parsed.solution) throw new Error('Exercice incomplet');
        return {
            diff: parsed.diff || (diff === 'Toutes' ? 'Intermédiaire' : diff),
            prompt: parsed.prompt,
            hint: parsed.hint || 'Vérifie la syntaxe attendue dans le mémo à droite.',
            solution: parsed.solution,
            rules: (parsed.keywords || []).map(k => new RegExp(String(k).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')),
            engine: parsed.engine
        };
    }

    async function regenerateCodeExercise() {
        const cfg = CODE_DOMAINS[activeCodeDomain];
        const diffFilter = $('codeDiffSel')?.value || 'Toutes';
        if ($('regenCodeBtn')) $('regenCodeBtn').disabled = true;
        if ($('regenCodeIcon')) $('regenCodeIcon').classList.add('spin');
        let ex = null;
        try { ex = await fetchGeminiCodeExercise(activeCodeDomain, diffFilter); } catch (_) {}
        if (!ex) {
            let tries = 0;
            do {
                const cand = pick(cfg.templates)();
                if (diffFilter === 'Toutes' || cand.diff === diffFilter) ex = cand;
                tries++;
            } while ((!ex || ex.prompt === lastCodePrompt) && tries < 30);
            if (!ex) ex = pick(cfg.templates)();
            ex.engine = 'Local';
        }
        curCodeEx = ex;
        lastCodePrompt = ex.prompt;
        codeSolved = false;
        if ($('cDomPill')) $('cDomPill').textContent = cfg.label;
        if ($('cDiffPill')) {
            $('cDiffPill').textContent = ex.diff;
            $('cDiffPill').className = ex.diff === 'Débutant' ? 'pill ai' : (ex.diff === 'Intermédiaire' ? 'pill warn' : 'pill');
        }
        if ($('cEnginePill')) $('cEnginePill').textContent = ex.engine;
        renderRichText($('codePromptBox'), ex.prompt);
        if ($('codeStatusLbl')) { $('codeStatusLbl').textContent = 'À résoudre'; $('codeStatusLbl').style.color = 'var(--tx2)'; }
        if ($('codeHintBox')) $('codeHintBox').classList.add('hidden');
        if ($('codeFbBox')) $('codeFbBox').classList.add('hidden');
        if ($('codeEditor')) { $('codeEditor').value = ''; $('codeEditor').placeholder = cfg.placeholder; }
        if ($('regenCodeBtn')) $('regenCodeBtn').disabled = false;
        if ($('regenCodeIcon')) $('regenCodeIcon').classList.remove('spin');
    }

    function showCodeFeedback(type, title, msg, solText = '') {
        const box = $('codeFbBox');
        if (!box) return;
        box.replaceChildren();
        box.className = `fb ${type}`;
        const s = document.createElement('strong');
        s.style.color = type === 'ok' ? 'var(--ok)' : (type === 'ko' ? 'var(--ko)' : 'var(--sky)');
        s.textContent = title;
        const p = document.createElement('p');
        p.style.marginTop = '5px';
        renderRichText(p, msg);
        box.append(s, p);
        if (solText) {
            const pre = document.createElement('pre');
            pre.className = 'sol-pre mono';
            renderHighlightedSQL(pre, solText);
            box.appendChild(pre);
        }
        box.classList.remove('hidden');
    }

    function validateCodeExercise() {
        const raw = $('codeEditor')?.value || '';
        if (!raw.trim()) return showCodeFeedback('ko', 'Éditeur vide', 'Écris ton code avant de lancer la validation.');
        const rules = curCodeEx?.rules || [];
        const passed = rules.length ? rules.every(rx => rx.test(raw)) : raw.trim().length > 10;
        if (passed) {
            const xpGain = curCodeEx.diff === 'Expert' ? 30 : (curCodeEx.diff === 'Intermédiaire' ? 20 : 15);
            if (!codeSolved) { codeSolved = true; stats.ok++; stats.tot++; stats.streak++; stats.xp += xpGain; saveStats(); }
            if ($('codeStatusLbl')) { $('codeStatusLbl').textContent = '✓ Validé'; $('codeStatusLbl').style.color = 'var(--ok)'; }
            showCodeFeedback('ok', `✅ Code validé ! (+${xpGain} XP)`, 'Tous les éléments structurels et syntaxiques attendus sont présents. Compare avec la solution de référence ci-dessous :', curCodeEx.solution);
        } else {
            stats.tot++; stats.streak = 0; saveStats();
            if ($('codeStatusLbl')) { $('codeStatusLbl').textContent = '✗ À corriger'; $('codeStatusLbl').style.color = 'var(--ko)'; }
            showCodeFeedback('ko', '❌ Structure incomplète', `Il manque un mot-clé, un symbole ou une instruction attendue. Indice : ${curCodeEx.hint}`);
        }
    }

    function openCodeDomain(domKey) {
        activeCodeDomain = CODE_DOMAINS[domKey] ? domKey : 'CPP';
        if ($('codeDomQuickSel')) $('codeDomQuickSel').value = activeCodeDomain;
        switchTab('code');
        document.querySelectorAll('#allDomainsNav .domain-btn[data-cdom]').forEach(b => {
            b.classList.toggle('active', b.dataset.cdom === activeCodeDomain);
        });
        if ($('codeKwBar')) $('codeKwBar').replaceChildren();
        attachKwBar('codeKwBar', 'codeEditor', CODE_DOMAINS[activeCodeDomain].keywords);
        renderCodeReference(activeCodeDomain);
        regenerateCodeExercise();
    }

    /* =====================================================================
       4. PERSISTANCE, THÈMES, TYPOGRAPHIE, SCHÉMA & TEMPLATES SQL MULTI-TABLES
       ===================================================================== */
    const EXTENDED_FONT_PALETTE = [
        '#ffffff', '#f8fafc', '#e2e8f0', '#cbd5e1', '#94a3b8', '#475569', '#1e293b', '#0f172a',
        '#fef08a', '#fde047', '#facc15', '#eab308', '#fed7aa', '#fdba74', '#fb923c', '#f97316',
        '#fecaca', '#fca5a5', '#f87171', '#ef4444', '#fbcfe8', '#f472b6', '#ec4899', '#db2777',
        '#e9d5ff', '#c084fc', '#a855f7', '#8b5cf6', '#bfdbfe', '#60a5fa', '#38bdf8', '#06b6d4',
        '#a7f3d0', '#34d399', '#10b981', '#22c55e', '#bef264', '#a3e635', '#fde68a', '#d97706'
    ];

    function normalizeHexColor(val) {
        const s = String(val || '').trim();
        if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toLowerCase();
        if (/^#[0-9a-fA-F]{3}$/.test(s)) {
            return '#' + s.slice(1).split('').map(ch => ch + ch).join('').toLowerCase();
        }
        return '';
    }

    function hslToHex(h, s, l) {
        s /= 100;
        l /= 100;
        const k = n => (n + h / 30) % 12;
        const a = s * Math.min(l, 1 - l);
        const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
        const toHex = x => Math.round(x * 255).toString(16).padStart(2, '0');
        return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`;
    }

    function saveStats() {
        try { localStorage.setItem(ST_STATS, JSON.stringify(stats)); } catch (_) {}
        updateHeader();
    }

    function applyTheme(t) {
        const safe = VALID_THEMES.includes(t) ? t : 'nuit-ardoise';
        uiPrefs.theme = safe;
        if (safe === 'nuit-ardoise') document.documentElement.removeAttribute('data-theme');
        else document.documentElement.setAttribute('data-theme', safe);
        if ($('themeSel')) $('themeSel').value = safe;
        try { localStorage.setItem(ST_UI, JSON.stringify(uiPrefs)); } catch (_) {}
    }

    function applyUiPrefs() {
        document.documentElement.style.setProperty('--ui-scale', String(uiPrefs.scale / 100));
        document.documentElement.style.setProperty('--font-size', `${uiPrefs.font}px`);
        document.documentElement.style.setProperty('--code-size', `${Math.max(12, uiPrefs.font - 1.5)}px`);

        const isBold = Boolean(uiPrefs.boldText);
        document.documentElement.classList.toggle('ui-bold-text', isBold);
        document.documentElement.style.setProperty('--ui-font-weight', isBold ? '700' : '400');

        const safeColor = normalizeHexColor(uiPrefs.fontColor);
        if (safeColor) {
            document.documentElement.style.setProperty('--tx', safeColor);
        } else {
            document.documentElement.style.removeProperty('--tx');
        }

        if ($('scaleRange')) $('scaleRange').value = String(uiPrefs.scale);
        if ($('scaleVal')) $('scaleVal').textContent = `${uiPrefs.scale}%`;
        if ($('fontRange')) $('fontRange').value = String(uiPrefs.font);
        if ($('fontVal')) $('fontVal').textContent = `${uiPrefs.font}px`;
        if ($('boldTextChk')) $('boldTextChk').checked = isBold;
        if ($('fontColorPicker')) $('fontColorPicker').value = safeColor || '#e6edf3';
        if ($('fontColorHex')) $('fontColorHex').value = safeColor;
        if ($('examChk')) $('examChk').checked = Boolean(uiPrefs.examMode);

        const sb = $('leftSidebar');
        if (sb) sb.classList.toggle('collapsed', Boolean(uiPrefs.sidebarCollapsed));
        if ($('sbToggleBtn')) {
            $('sbToggleBtn').textContent = uiPrefs.sidebarCollapsed ? '»' : '«';
            $('sbToggleBtn').setAttribute('aria-expanded', String(!uiPrefs.sidebarCollapsed));
        }

        try { localStorage.setItem(ST_UI, JSON.stringify(uiPrefs)); } catch (_) {}
    }

    function initTypographySettingsControls() {
        on('boldTextChk', 'change', (e) => {
            uiPrefs.boldText = Boolean(e.target.checked);
            applyUiPrefs();
        });

        on('fontColorPicker', 'input', (e) => {
            uiPrefs.fontColor = normalizeHexColor(e.target.value);
            applyUiPrefs();
        });

        on('fontColorHex', 'input', (e) => {
            const hex = normalizeHexColor(e.target.value);
            if (hex) {
                uiPrefs.fontColor = hex;
                applyUiPrefs();
            } else if (!e.target.value.trim()) {
                uiPrefs.fontColor = '';
                applyUiPrefs();
            }
        });

        on('fontColorHue', 'input', (e) => {
            uiPrefs.fontColor = hslToHex(Number(e.target.value), 92, 62);
            applyUiPrefs();
        });

        const swatchBox = $('fontPaletteSwatches');
        if (swatchBox && !swatchBox.dataset.ready) {
            swatchBox.dataset.ready = '1';
            swatchBox.replaceChildren();
            EXTENDED_FONT_PALETTE.forEach(hex => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'color-swatch-btn';
                btn.title = hex;
                btn.setAttribute('aria-label', `Couleur ${hex}`);
                btn.style.cssText = `width:22px;height:22px;border-radius:6px;border:1px solid var(--bd);background:${hex};cursor:pointer;`;
                btn.onclick = () => {
                    uiPrefs.fontColor = hex;
                    applyUiPrefs();
                };
                swatchBox.appendChild(btn);
            });
        }

        on('resetFontColorBtn', 'click', () => {
            uiPrefs.fontColor = '';
            applyUiPrefs();
        });
    }

    function loadState() {
        try {
            const s = JSON.parse(localStorage.getItem(ST_STATS) || 'null');
            if (s && typeof s === 'object') Object.assign(stats, s);
            const u = JSON.parse(localStorage.getItem(ST_UI) || 'null');
            if (u && typeof u === 'object') Object.assign(uiPrefs, u);
        } catch (_) {}
        applyTheme(uiPrefs.theme);
        applyUiPrefs();
        updateHeader();
    }

    function startExamTimer() {
        clearInterval(examTimer);
        const pill = $('timerPill');
        const sqlView = $('sqlView');
        if (!pill || !sqlView) return;
        const onSql = !sqlView.classList.contains('hidden');
        if (!uiPrefs.examMode || !onSql || solved) { pill.classList.add('hidden'); return; }
        examLeft = 90;
        pill.classList.remove('hidden');
        const tick = () => {
            const mm = String(Math.floor(examLeft / 60)).padStart(2, '0');
            const ss = String(examLeft % 60).padStart(2, '0');
            pill.textContent = `⏱️ ${mm}:${ss}`;
            if (examLeft <= 0) {
                clearInterval(examTimer);
                showFeedback('ko', '⏱️ Temps écoulé !', 'Le chronomètre de 90s est terminé. Regarde la solution ou régénère une question.', cur?.solution);
            }
            examLeft--;
        };
        tick();
        examTimer = setInterval(tick, 1000);
    }

    function buildSchemaUI() {
        const body = $('schemaBody');
        if (!body) return;
        body.replaceChildren();
        SCHEMA_META.forEach(meta => {
            const card = document.createElement('div');
            card.className = `tbl-card ${meta.cls}`;
            const top = document.createElement('div');
            top.className = 'flex-bt';
            const title = document.createElement('strong');
            title.className = 'mono';
            title.style.fontSize = '.85rem';
            title.textContent = meta.name;
            const tags = document.createElement('div');
            tags.className = 'row';
            const pk = document.createElement('span'); pk.className = 'key-tag'; pk.textContent = meta.pk; tags.appendChild(pk);
            if (meta.fk) { const fk = document.createElement('span'); fk.className = 'key-tag fk'; fk.textContent = meta.fk; tags.appendChild(fk); }
            top.append(title, tags);

            const sig = document.createElement('div');
            sig.className = 'meta';
            sig.textContent = meta.sig;

            const wrap = document.createElement('div');
            wrap.className = 'tbl-wrap';
            const tbl = document.createElement('table');
            const rows = DB_ROWS[meta.name.toLowerCase()] || [];
            const cols = Object.keys(rows[0] || {});
            const hr = tbl.createTHead().insertRow();
            cols.forEach(c => { const th = document.createElement('th'); th.textContent = c; hr.appendChild(th); });
            const tb = tbl.createTBody();
            rows.forEach(r => {
                const tr = tb.insertRow();
                cols.forEach(c => {
                    const td = tr.insertCell();
                    const v = r[c];
                    td.textContent = v == null ? 'NULL' : (typeof v === 'string' && !/^\d{4}-/.test(v) ? `'${v}'` : String(v));
                    if (typeof v === 'number') td.style.color = 'var(--warn)';
                    else if (typeof v === 'string' && !/^\d{4}-/.test(v)) td.style.color = 'var(--ok)';
                });
            });
            wrap.appendChild(tbl);
            card.append(top, sig, wrap);
            body.appendChild(card);
        });
    }

    const VILLES = ['Nice', 'Lille', 'Cergy', 'Marseille'];
    const CLIENTS = ['Pierre', 'Simon', 'Marie'];

    const COURS_TEMPLATES = [
        () => { const t = pick(['Employer', 'Achat', 'Agence', 'Utilisateur']); return { concept: 'SELECT', diff: 'Débutant', prompt: `Affiche toutes les colonnes et toutes les lignes de la table \`${t}\`.`, hint: `Utilise \`SELECT * FROM ${t};\`.`, solution: `SELECT * FROM ${t};` }; },
        () => ({ concept: 'SELECT', diff: 'Débutant', prompt: 'Dans `Employer`, affiche les différents `Age` sans doublons (`DISTINCT`).', hint: 'Place `DISTINCT` juste après `SELECT` : `SELECT DISTINCT Age FROM Employer;`.', solution: 'SELECT DISTINCT Age FROM Employer;' }),
        () => ({ concept: 'SELECT', diff: 'Débutant', prompt: 'Dans `Employer`, affiche uniquement `Nom` et `Prenom` des employés ayant renseigné `Code_postal` (`IS NOT NULL`).', hint: 'Utilise `WHERE Code_postal IS NOT NULL` (pas `= NULL`).', solution: 'SELECT Nom, Prenom FROM Employer WHERE Code_postal IS NOT NULL;' }),
        () => ({ concept: 'SELECT', diff: 'Débutant', prompt: 'Dans `Utilisateur`, affiche `Nom`, `Prenom` et `Email` des utilisateurs dont `Age` est `NULL`.', hint: 'Utilise `WHERE Age IS NULL` (jamais `= NULL`).', solution: 'SELECT Nom, Prenom, Email FROM Utilisateur WHERE Age IS NULL;' }),
        () => { const v = pick(VILLES); return { concept: 'WHERE', diff: 'Débutant', prompt: `Dans \`Employer\`, affiche les employés travaillant à \`'${v}'\`.`, hint: `Entoure la ville de guillemets simples : \`WHERE Ville = '${v}'\`.`, solution: `SELECT * FROM Employer WHERE Ville = '${v}';` }; },
        () => ({ concept: 'WHERE', diff: 'Débutant', prompt: 'Dans `Employer`, affiche les employés travaillant à `\'Lille\'`, `\'Nice\'` ou `\'Marseille\'` avec `IN`.', hint: 'Écris `WHERE Ville IN (\'Lille\', \'Nice\', \'Marseille\')`.', solution: "SELECT * FROM Employer WHERE Ville IN ('Lille', 'Nice', 'Marseille');", alts: ["SELECT * FROM Employer WHERE Ville IN ('Nice', 'Lille', 'Marseille');"] }),
        () => { const [lo, hi] = pick([[1200, 1800], [1500, 1900]]); return { concept: 'WHERE', diff: 'Débutant', prompt: `Dans \`Employer\`, affiche les employés dont \`Salaire\` est compris entre \`${lo}\` et \`${hi}\` inclus.`, hint: `Utilise \`BETWEEN ${lo} AND ${hi}\`.`, solution: `SELECT * FROM Employer WHERE Salaire BETWEEN ${lo} AND ${hi};` }; },
        () => ({ concept: 'WHERE', diff: 'Intermédiaire', prompt: 'Dans `Employer`, affiche les employés de `\'Nice\'` dont `Age > 50` (avec `AND`).', hint: 'Relie les deux critères avec `AND` : `WHERE Ville = \'Nice\' AND Age > 50`.', solution: "SELECT * FROM Employer WHERE Ville = 'Nice' AND Age > 50;", alts: ["SELECT * FROM Employer WHERE Age > 50 AND Ville = 'Nice';"] }),
        () => ({ concept: 'WHERE', diff: 'Intermédiaire', prompt: 'Dans `Employer`, affiche les employés dont `Prenom` commence par `\'A\'` et se termine par `\'x\'` (`LIKE`).', hint: 'Le joker `%` remplace n\'importe quelle suite de caractères : `LIKE \'A%x\'`.', solution: "SELECT * FROM Employer WHERE Prenom LIKE 'A%x';" }),
        () => ({ concept: 'WHERE', diff: 'Expert', prompt: 'Dans `Employer`, affiche les employés habitant `\'Nice\'` ou `\'Lille\'` dont le `Salaire` est entre `1500` et `1900` (`(...) AND ... BETWEEN ...`).', hint: 'Regroupe les villes entre parenthèses : `WHERE (Ville = \'Nice\' OR Ville = \'Lille\') AND Salaire BETWEEN 1500 AND 1900;`.', solution: "SELECT * FROM Employer WHERE (Ville = 'Nice' OR Ville = 'Lille') AND Salaire BETWEEN 1500 AND 1900;" }),
        () => ({ concept: 'ORDER BY', diff: 'Intermédiaire', prompt: 'Dans `Employer`, affiche les lignes où `Salaire > 1500`, triées par `Nom` croissant (`ASC`) puis par `Prenom` décroissant (`DESC`).', hint: 'Ajoute `ORDER BY Nom ASC, Prenom DESC` après la clause `WHERE`.', solution: 'SELECT * FROM Employer WHERE Salaire > 1500 ORDER BY Nom ASC, Prenom DESC;' }),
        () => { const n = pick([1, 2, 3]); return { concept: 'ORDER BY', diff: 'Intermédiaire', prompt: `Dans \`Achat\`, affiche les \`${n}\` achat(s) ayant le plus grand \`tarif\`.`, hint: `Combine \`ORDER BY tarif DESC\` et \`LIMIT ${n}\`.`, solution: `SELECT * FROM Achat ORDER BY tarif DESC LIMIT ${n};` }; },
        () => ({ concept: 'ORDER BY', diff: 'Expert', prompt: 'Dans `Achat`, affiche chaque `client` et son total `SUM(tarif) AS total`, trié par `total` décroissant.', hint: 'Regroupe avec `GROUP BY client` puis trie avec `ORDER BY total DESC`.', solution: 'SELECT client, SUM(tarif) AS total FROM Achat GROUP BY client ORDER BY total DESC;' }),
        () => ({ concept: 'Agrégation', diff: 'Débutant', prompt: 'Compte le nombre d\'employés dont le `Salaire` est entre `1200` et `1800` avec `COUNT(*)`.', hint: 'Utilise `SELECT COUNT(*) FROM Employer WHERE Salaire BETWEEN 1200 AND 1800;`.', solution: 'SELECT COUNT(*) FROM Employer WHERE Salaire BETWEEN 1200 AND 1800;' }),
        () => ({ concept: 'Agrégation', diff: 'Intermédiaire', prompt: 'Calcule le salaire moyen `AVG(Salaire)` sur la table `Employer`.', hint: 'Écris `SELECT AVG(Salaire) FROM Employer;`.', solution: 'SELECT AVG(Salaire) FROM Employer;' }),
        () => ({ concept: 'Agrégation', diff: 'Expert', prompt: 'Calcule le nombre de villes distinctes `COUNT(DISTINCT Ville)` dans `Employer`.', hint: 'Place `DISTINCT` à l\'intérieur de `COUNT(DISTINCT Ville)`.', solution: 'SELECT COUNT(DISTINCT Ville) FROM Employer;' }),
        () => ({ concept: 'GROUP BY', diff: 'Intermédiaire', prompt: 'Dans `Achat`, affiche pour chaque `client` la somme de ses achats `SUM(tarif)`.', hint: 'Regroupe les lignes avec `GROUP BY client`.', solution: 'SELECT client, SUM(tarif) FROM Achat GROUP BY client;' }),
        () => ({ concept: 'GROUP BY', diff: 'Intermédiaire', prompt: 'Dans `Achat`, affiche les `client` et `SUM(tarif)` uniquement pour ceux dont la somme est `> 40` (`HAVING`).', hint: 'Filtre l\'agrégat avec `HAVING SUM(tarif) > 40` après `GROUP BY client`.', solution: 'SELECT client, SUM(tarif) FROM Achat GROUP BY client HAVING SUM(tarif) > 40;' }),
        () => ({ concept: 'GROUP BY', diff: 'Expert', prompt: 'Dans `Employer`, affiche chaque `Ville` et son salaire moyen `AVG(Salaire)`, uniquement pour les villes ayant une moyenne `> 1600`, triées par `Ville` croissant.', hint: 'Combine `GROUP BY Ville`, `HAVING AVG(Salaire) > 1600` et `ORDER BY Ville ASC`.', solution: 'SELECT Ville, AVG(Salaire) FROM Employer GROUP BY Ville HAVING AVG(Salaire) > 1600 ORDER BY Ville ASC;' }),
        () => ({ concept: 'JOIN', diff: 'Intermédiaire', prompt: 'Affiche `Region`, `Nom` et `Prenom` des employés rattachés à une agence à `\'Lille\'` (`Employer.Ref = Agence.Ref` et `Localite = \'Lille\'`).', hint: 'Relie `Employer` et `Agence` sur `Ref` puis filtre sur `Localite = \'Lille\'`.', solution: "SELECT Region, Nom, Prenom FROM Employer, Agence WHERE Employer.Ref = Agence.Ref AND Localite = 'Lille';", alts: ["SELECT Region, Nom, Prenom FROM Employer INNER JOIN Agence ON Employer.Ref = Agence.Ref WHERE Localite = 'Lille';"] }),
        () => ({ concept: 'JOIN', diff: 'Expert', prompt: 'En reliant `Employer` et `Agence` sur `Ref` (`JOIN`), affiche pour chaque `Region` le nombre d\'employés `COUNT(*)` trié par `Region` croissant.', hint: 'Utilise `INNER JOIN Agence ON Employer.Ref = Agence.Ref`, `GROUP BY Region` et `ORDER BY Region ASC`.', solution: 'SELECT Region, COUNT(*) FROM Employer INNER JOIN Agence ON Employer.Ref = Agence.Ref GROUP BY Region ORDER BY Region ASC;' }),
        () => { const c = pick(CLIENTS); return { concept: 'DML', diff: 'Débutant', prompt: `Dans \`Achat (client, tarif, date)\`, ajoute un achat de \`'${c}'\` pour \`75\` à la date \`'2012-12-10'\`.`, hint: `Syntaxe : \`INSERT INTO Achat (client, tarif, date) VALUES ('${c}', 75, '2012-12-10');\`.`, solution: `INSERT INTO Achat (client, tarif, date) VALUES ('${c}', 75, '2012-12-10');` }; },
        () => ({ concept: 'DML', diff: 'Intermédiaire', prompt: 'Dans `Employer`, augmente de 20 % le `Salaire` (`Salaire * 1.2`) des employés de `\'Nice\'` ayant `Age > 50`.', hint: 'Utilise `UPDATE Employer SET Salaire = Salaire * 1.2 WHERE Ville = \'Nice\' AND Age > 50;`.', solution: "UPDATE Employer SET Salaire = Salaire * 1.2 WHERE Ville = 'Nice' AND Age > 50;" }),
        () => ({ concept: 'DML', diff: 'Expert', prompt: 'Dans `Employer`, augmente le `Salaire` de `100` (`Salaire + 100`) pour les employés de `\'Nice\'` dont le `Code_postal` n\'est pas `NULL`.', hint: 'Utilise `UPDATE Employer SET Salaire = Salaire + 100 WHERE Ville = \'Nice\' AND Code_postal IS NOT NULL;`.', solution: "UPDATE Employer SET Salaire = Salaire + 100 WHERE Ville = 'Nice' AND Code_postal IS NOT NULL;" }),
        () => ({ concept: 'DML', diff: 'Débutant', prompt: 'Dans `Employer`, supprime les employés travaillant à `\'Nice\'` (`DELETE FROM ... WHERE ...`).', hint: 'N\'oublie pas le `WHERE` : `DELETE FROM Employer WHERE Ville = \'Nice\';`.', solution: "DELETE FROM Employer WHERE Ville = 'Nice';" })
    ];

    const UNIVERSITE_TEMPLATES = [
        () => ({ concept: 'SELECT', diff: 'Débutant', prompt: 'Dans `Etudiant`, affiche `nom` et `filiere` des étudiants de la `promo = 2026`.', hint: 'Utilise `SELECT nom, filiere FROM Etudiant WHERE promo = 2026;`.', solution: 'SELECT nom, filiere FROM Etudiant WHERE promo = 2026;' }),
        () => ({ concept: 'WHERE', diff: 'Débutant', prompt: 'Dans `Cours`, affiche les cours ayant `credits >= 6`.', hint: 'Filtre avec `WHERE credits >= 6`.', solution: 'SELECT * FROM Cours WHERE credits >= 6;' }),
        () => ({ concept: 'Agrégation', diff: 'Intermédiaire', prompt: 'Calcule la note moyenne `AVG(note)` dans la table `Inscription`.', hint: 'Utilise `SELECT AVG(note) FROM Inscription;`.', solution: 'SELECT AVG(note) FROM Inscription;' }),
        () => ({ concept: 'GROUP BY', diff: 'Intermédiaire', prompt: 'Dans `Inscription`, affiche chaque `code_cours` et sa moyenne `AVG(note)` uniquement si la moyenne est `> 14`.', hint: 'Combine `GROUP BY code_cours` et `HAVING AVG(note) > 14`.', solution: 'SELECT code_cours, AVG(note) FROM Inscription GROUP BY code_cours HAVING AVG(note) > 14;' }),
        () => ({ concept: 'JOIN', diff: 'Expert', prompt: 'Relie `Etudiant` et `Inscription` sur `id_etudiant` pour afficher `nom` et `note` des étudiants ayant `note >= 15`.', hint: 'Utilise `INNER JOIN Inscription ON Etudiant.id_etudiant = Inscription.id_etudiant WHERE note >= 15`.', solution: 'SELECT nom, note FROM Etudiant INNER JOIN Inscription ON Etudiant.id_etudiant = Inscription.id_etudiant WHERE note >= 15;' }),
        () => ({ concept: 'DML', diff: 'Débutant', prompt: 'Dans `Inscription (id_etudiant, code_cours, note)`, insère une note de `17.5` pour `id_etudiant = 2` sur `\'PY303\'`.', hint: 'Utilise `INSERT INTO Inscription (id_etudiant, code_cours, note) VALUES (2, \'PY303\', 17.5);`.', solution: "INSERT INTO Inscription (id_etudiant, code_cours, note) VALUES (2, 'PY303', 17.5);" })
    ];

    const LOGISTIQUE_TEMPLATES = [
        () => ({ concept: 'SELECT', diff: 'Débutant', prompt: 'Dans `Colis`, affiche `destinataire` et `poids_kg` des colis dont le `statut = \'EN_TRANSIT\'`.', hint: 'Utilise `SELECT destinataire, poids_kg FROM Colis WHERE statut = \'EN_TRANSIT\';`.', solution: "SELECT destinataire, poids_kg FROM Colis WHERE statut = 'EN_TRANSIT';" }),
        () => ({ concept: 'ORDER BY', diff: 'Intermédiaire', prompt: 'Dans `Colis`, affiche tous les colis triés par `poids_kg` décroissant (`DESC`).', hint: 'Ajoute `ORDER BY poids_kg DESC`.', solution: 'SELECT * FROM Colis ORDER BY poids_kg DESC;' }),
        () => ({ concept: 'GROUP BY', diff: 'Intermédiaire', prompt: 'Dans `Colis`, affiche chaque `statut` et le poids total `SUM(poids_kg)`.', hint: 'Regroupe avec `GROUP BY statut` et calcule `SUM(poids_kg)`.', solution: 'SELECT statut, SUM(poids_kg) FROM Colis GROUP BY statut;' }),
        () => ({ concept: 'JOIN', diff: 'Expert', prompt: 'Relie `Livreur` et `Entrepot` sur `id_entrepot` pour afficher `nom` du livreur et `ville` de l\'entrepôt.', hint: 'Utilise `SELECT nom, ville FROM Livreur INNER JOIN Entrepot ON Livreur.id_entrepot = Entrepot.id_entrepot;`.', solution: 'SELECT nom, ville FROM Livreur INNER JOIN Entrepot ON Livreur.id_entrepot = Entrepot.id_entrepot;' }),
        () => ({ concept: 'DML', diff: 'Intermédiaire', prompt: 'Dans `Colis`, passe le `statut` à `\'LIVRE\'` pour les colis ayant `statut = \'RETARD\'`.', hint: 'Utilise `UPDATE Colis SET statut = \'LIVRE\' WHERE statut = \'RETARD\';`.', solution: "UPDATE Colis SET statut = 'LIVRE' WHERE statut = 'RETARD';" }),
        () => ({ concept: 'DML', diff: 'Débutant', prompt: 'Dans `Colis`, supprime les colis dont le `statut = \'LIVRE\'`.', hint: 'Utilise `DELETE FROM Colis WHERE statut = \'LIVRE\';`.', solution: "DELETE FROM Colis WHERE statut = 'LIVRE';" })
    ];

    function getLocalTemplatesForActivePack() {
        if (activePackKey === 'universite') return UNIVERSITE_TEMPLATES;
        if (activePackKey === 'logistique') return LOGISTIQUE_TEMPLATES;
        return COURS_TEMPLATES;
    }

    async function fetchGeminiExercise(diff, concept) {
        const parsed = await requestHybridAI({ type: 'sql', diff, concept, dataset: activePackKey });
        if (!parsed.prompt || !parsed.solution) throw new Error('Exercice incomplet');
        return parsed;
    }

    async function regenerate() {
        const diff = $('diffSel')?.value || 'Toutes';
        const concept = $('conceptSel')?.value || 'Toutes';
        if ($('regenBtn')) $('regenBtn').disabled = true;
        if ($('regenIcon')) $('regenIcon').classList.add('spin');
        let ex = null;
        try {
            ex = await fetchGeminiExercise(diff, concept);
        } catch (error) {
            if ($('alertTxt')) $('alertTxt').textContent = `IA indisponible : ${error.message}. Bascule sur le moteur local.`;
            if ($('alertBar')) $('alertBar').classList.remove('hidden');
        }
        const pool = getLocalTemplatesForActivePack();
        if (!ex) {
            let tries = 0;
            do {
                const candidate = pick(pool)();
                if ((diff === 'Toutes' || candidate.diff === diff) && (concept === 'Toutes' || candidate.concept === concept)) ex = candidate;
                tries++;
            } while ((!ex || ex.prompt === lastSig) && tries < 60);
            if (!ex) ex = pick(pool)();
            ex.engine = 'Local';
        }
        cur = ex;
        lastSig = ex.prompt;
        solved = false;
        if ($('bConcept')) $('bConcept').textContent = ex.concept;
        if ($('bDiff')) $('bDiff').textContent = ex.diff;
        if ($('bEngine')) $('bEngine').textContent = ex.engine;
        renderRichText($('promptBox'), ex.prompt);
        if ($('statusLbl')) { $('statusLbl').textContent = 'À résoudre'; $('statusLbl').style.color = 'var(--tx2)'; }
        if ($('hintBox')) $('hintBox').classList.add('hidden');
        if ($('fbBox')) $('fbBox').classList.add('hidden');
        if ($('editor')) $('editor').value = '';
        if ($('regenBtn')) $('regenBtn').disabled = false;
        if ($('regenIcon')) $('regenIcon').classList.remove('spin');
        startExamTimer();
    }

    /* =====================================================================
       5. EXÉCUTION EN MÉMOIRE & VALIDATION SQL
       ===================================================================== */
    function evalSelect(sql) {
        return runSelect(sql, DB_ROWS);
    }

    function evalDML(sql) {
        return runDML(sql, DB_ROWS);
    }

    function renderExpectedResult(container, sql) {
        if (!container) return;
        const exec = /^\s*SELECT\b/i.test(sql) ? evalSelect(sql) : evalDML(sql);
        const box = document.createElement('div');
        box.className = 'res-box';
        const head = document.createElement('div');
        head.className = 'res-head';
        const title = document.createElement('span');
        title.textContent = '📊 Résultat attendu sur la base';
        const badge = document.createElement('span');
        badge.className = 'pill';
        badge.textContent = exec?.kind === 'table' ? `${exec.rows.length} ligne(s)` : (exec?.kind === 'scalar' ? 'Valeur agrégée' : 'Simulation');
        head.append(title, badge);
        box.appendChild(head);
        if (!exec) {
            const p = document.createElement('p');
            p.className = 'res-note';
            p.textContent = 'Aperçu non disponible pour cette variante ; reportez-vous à la solution ci-dessus.';
            box.appendChild(p);
            container.appendChild(box);
            return;
        }
        if (exec.kind === 'scalar') {
            const note = document.createElement('p');
            note.className = 'res-note';
            note.textContent = `${exec.label} calculé sur ${exec.count} ligne(s) correspondante(s) :`;
            const pill = document.createElement('span');
            pill.className = 'scalar-pill';
            pill.textContent = String(exec.value);
            box.append(note, pill);
            container.appendChild(box);
            return;
        }
        if (exec.summary) {
            const sum = document.createElement('p');
            sum.className = 'res-note';
            renderRichText(sum, exec.summary);
            box.appendChild(sum);
        }
        const wrap = document.createElement('div');
        wrap.className = 'tbl-wrap';
        const tbl = document.createElement('table');
        const hr = tbl.createTHead().insertRow();
        exec.cols.forEach(c => { const th = document.createElement('th'); th.textContent = c; hr.appendChild(th); });
        const tbody = tbl.createTBody();
        if (!exec.rows.length) {
            const td = tbody.insertRow().insertCell();
            td.colSpan = Math.max(1, exec.cols.length);
            td.style.color = 'var(--tx2)';
            td.textContent = 'Aucune ligne retournée';
        } else {
            exec.rows.forEach(r => {
                const tr = tbody.insertRow();
                exec.cols.forEach(c => {
                    const td = tr.insertCell();
                    const v = r[c];
                    td.textContent = v == null ? 'NULL' : String(v);
                    if (typeof v === 'number') td.style.color = 'var(--warn)';
                });
            });
        }
        wrap.appendChild(tbl);
        box.appendChild(wrap);
        container.appendChild(box);
    }

    function diagnose(raw) {
        const l = raw.toLowerCase().trim();
        const knownTbls = Object.keys(DB_ROWS);
        const tblPattern = new RegExp(`\\b(${knownTbls.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`, 'i');
        if (l.startsWith('select') && !/\bfrom\b/.test(l)) return `Il manque \`FROM\` suivi du nom d'une table active (${knownTbls.join(', ')}).`;
        if (!tblPattern.test(l)) return `Table inconnue dans le jeu actif : vérifie le schéma (${knownTbls.join(', ')}).`;
        if (/(id|age|salaire|tarif|credits|promo|note|poids_kg|capacite)\s*[=<>!]+\s*['"]\d/.test(l)) return 'Les nombres s\'écrivent sans guillemets en SQL.';
        if (/=\s*null\b/.test(l)) return 'Utilise `IS NULL` ou `IS NOT NULL` plutôt que `= NULL`.';
        if (/ville\s*=\s*(nice|lille|cergy|marseille|lyon|valence|grenoble)\b/.test(l)) return 'Entoure les chaînes de caractères d\'apostrophes, ex. `\'Nice\'`.';
        if ((l.startsWith('update') || l.startsWith('delete')) && !/\bwhere\b/.test(l)) return 'Sans clause `WHERE`, toute la table serait modifiée ou supprimée !';
        if (/\bjoin\b/.test(l) && !/\bon\b/.test(l)) return 'Une jointure `JOIN` nécessite une condition `ON` reliant les clés.';
        return 'Vérifie l\'orthographe exacte des colonnes, les opérateurs (`IN`, `BETWEEN`, `LIKE`, `GROUP BY`, `HAVING`) et les apostrophes.';
    }

    function showFeedback(type, title, msg, sqlText, showResult = false) {
        const box = $('fbBox');
        if (!box) return;
        box.replaceChildren();
        box.className = `fb ${type}`;
        const strong = document.createElement('strong');
        strong.style.color = type === 'ok' ? 'var(--ok)' : (type === 'ko' ? 'var(--ko)' : 'var(--sky)');
        strong.textContent = title;
        const p = document.createElement('p');
        p.style.marginTop = '5px';
        renderRichText(p, msg);
        box.append(strong, p);
        if (sqlText) {
            const pre = document.createElement('pre');
            pre.className = 'sol-pre mono';
            renderHighlightedSQL(pre, sqlText);
            box.appendChild(pre);
        }
        if (showResult && sqlText) renderExpectedResult(box, sqlText);
        box.classList.remove('hidden');
    }

    function sameSelectResult(userSql, expectedSql) {
        return compareSelectResult(userSql, expectedSql, DB_ROWS);
    }

    function validate() {
        const raw = $('editor')?.value || '';
        if (!raw.trim()) return showFeedback('ko', 'Éditeur vide', 'Saisis une requête SQL avant de valider.');
        const expectedQueries = [cur.solution, ...(cur.alts || [])].filter(Boolean);
        const exactMatch = expectedQueries.some(query => normSQL(query) === normSQL(raw));
        const equivalentMatch = !exactMatch && expectedQueries.some(query =>
            sameSelectResult(raw, query) || compareDmlResult(raw, query, DB_ROWS)
        );
        if (exactMatch || equivalentMatch) {
            const bonus = uiPrefs.examMode && examLeft > 0 ? 10 : 0;
            if (!solved) { solved = true; clearInterval(examTimer); stats.ok++; stats.tot++; stats.streak++; stats.xp += (15 + bonus); saveStats(); }
            if ($('statusLbl')) { $('statusLbl').textContent = '✓ Validée'; $('statusLbl').style.color = 'var(--ok)'; }
            showFeedback('ok', `${equivalentMatch ? '✓ Résultat équivalent' : '✓ Requête exacte'} (+${15 + bonus} XP)`, equivalentMatch ? 'Ta requête produit le même résultat que la solution sur les données actives.' : 'Bien joué, la syntaxe et la logique sont conformes.', raw.trim(), true);
        } else {
            stats.tot++; stats.streak = 0; saveStats();
            if ($('statusLbl')) { $('statusLbl').textContent = '✗ Incorrecte'; $('statusLbl').style.color = 'var(--ko)'; }
            showFeedback('ko', '❌ Pas tout à fait...', diagnose(raw));
        }
    }

    /* =====================================================================
       6. ATELIER CRÉATION & MODIFICATION (CREATE, PK, FK, ALTER, UPDATE, LCD)
       ===================================================================== */
    const DDL_EXERCISES = [
        {
            cat: 'CREATE', diff: 'Débutant',
            prompt: 'Crée la table `Utilisateur` avec `Id INT NOT NULL`, `Nom VARCHAR(100) NOT NULL`, `Prenom VARCHAR(100) NOT NULL`, `Email VARCHAR(255) NOT NULL` et `Pays VARCHAR(255) DEFAULT \'France\'`.',
            hint: 'Utilise `CREATE TABLE Utilisateur (Id INT NOT NULL, Nom VARCHAR(100) NOT NULL, Prenom VARCHAR(100) NOT NULL, Email VARCHAR(255) NOT NULL, Pays VARCHAR(255) DEFAULT \'France\');`.',
            solution: "CREATE TABLE Utilisateur (\n  Id INT NOT NULL,\n  Nom VARCHAR(100) NOT NULL,\n  Prenom VARCHAR(100) NOT NULL,\n  Email VARCHAR(255) NOT NULL,\n  Pays VARCHAR(255) DEFAULT 'France'\n);",
            beforeDesc: 'Création de la table `Utilisateur` (LDD — `CREATE TABLE`) :',
            beforeCols: [['—', 'Aucune colonne définie', '—']],
            check(raw) {
                return parseCreateTable(raw, 'utilisateur', ['id', 'nom', 'prenom', 'email', 'pays'], [], []);
            }
        },
        {
            cat: 'CREATE', diff: 'Intermédiaire',
            prompt: 'Crée la table `Prime` avec `id_prime INT` en clé primaire (`PRIMARY KEY`), `id_employer INT` en clé étrangère référençant `Employer(Id)`, `montant FLOAT NOT NULL` et `active BOOLEAN`.',
            hint: 'Syntaxe : `CREATE TABLE Prime (id_prime INT PRIMARY KEY, id_employer INT, montant FLOAT NOT NULL, active BOOLEAN, FOREIGN KEY (id_employer) REFERENCES Employer(Id));`',
            solution: 'CREATE TABLE Prime (\n  id_prime INT PRIMARY KEY,\n  id_employer INT,\n  montant FLOAT NOT NULL,\n  active BOOLEAN,\n  FOREIGN KEY (id_employer) REFERENCES Employer(Id)\n);',
            beforeDesc: 'Création d\'une table avec clé primaire et clé étrangère vers `Employer` :',
            beforeCols: [['—', 'Aucune colonne définie', '—']],
            check(raw) {
                return parseCreateTable(raw, 'prime', ['id_prime', 'id_employer', 'montant', 'active'], ['id_prime'], [{ col: 'id_employer', refTable: 'employer', refCol: 'id' }]);
            }
        },
        {
            cat: 'ALTER', diff: 'Débutant',
            prompt: 'Modifie la table `Utilisateur` pour ajouter la colonne `Adresse_rue VARCHAR(255)` avec `ALTER TABLE ... ADD`.',
            hint: 'Utilise `ALTER TABLE Utilisateur ADD Adresse_rue VARCHAR(255);` (ou `ADD COLUMN`).',
            solution: 'ALTER TABLE Utilisateur ADD Adresse_rue VARCHAR(255);',
            beforeDesc: 'Structure actuelle de la table `Utilisateur` :',
            beforeCols: [['Id', 'INT', 'NOT NULL'], ['Nom', 'VARCHAR(100)', 'NOT NULL'], ['Prenom', 'VARCHAR(100)', 'NOT NULL'], ['Email', 'VARCHAR(255)', 'NOT NULL']],
            check(raw) {
                const m = raw.trim().replace(/;+\s*$/, '').match(/^ALTER\s+TABLE\s+Utilisateur\s+ADD(?:\s+COLUMN)?\s+Adresse_rue\s+VARCHAR\s*\(\s*255\s*\)$/i);
                if (!m) return { ok: false, msg: 'Syntaxe attendue : `ALTER TABLE Utilisateur ADD Adresse_rue VARCHAR(255);`.' };
                return { ok: true, afterCols: [['Id', 'INT', 'NOT NULL'], ['Nom', 'VARCHAR(100)', 'NOT NULL'], ['Prenom', 'VARCHAR(100)', 'NOT NULL'], ['Email', 'VARCHAR(255)', 'NOT NULL'], ['Adresse_rue', 'VARCHAR(255)', 'AJOUTÉE']] };
            }
        },
        {
            cat: 'ALTER', diff: 'Intermédiaire',
            prompt: 'Modifie la colonne `Pays` de la table `Utilisateur` pour qu\'elle soit de type `CHAR(2)` avec `ALTER TABLE ... MODIFY`.',
            hint: 'Écris `ALTER TABLE Utilisateur MODIFY Pays CHAR(2);` (ou `MODIFY COLUMN`).',
            solution: 'ALTER TABLE Utilisateur MODIFY Pays CHAR(2);',
            beforeDesc: 'Colonne `Pays` actuelle dans `Utilisateur` :',
            beforeCols: [['Pays', 'VARCHAR(255)', 'DEFAULT Fr']],
            check(raw) {
                const m = raw.trim().replace(/;+\s*$/, '').match(/^ALTER\s+TABLE\s+Utilisateur\s+MODIFY(?:\s+COLUMN)?\s+Pays\s+CHAR\s*\(\s*2\s*\)$/i);
                if (!m) return { ok: false, msg: 'Attendu : `ALTER TABLE Utilisateur MODIFY Pays CHAR(2);`.' };
                return { ok: true, afterCols: [['Pays', 'CHAR(2)', 'MODIFIÉE']] };
            }
        },
        {
            cat: 'ALTER', diff: 'Intermédiaire',
            prompt: 'Dans `Utilisateur`, renomme la colonne `Date_naissance` en `Age` avec type `INT` via `ALTER TABLE ... CHANGE`.',
            hint: 'Syntaxe du cours : `ALTER TABLE Utilisateur CHANGE Date_naissance Age INT;`',
            solution: 'ALTER TABLE Utilisateur CHANGE Date_naissance Age INT;',
            beforeDesc: 'Renommage de colonne avec `CHANGE` (LDD) :',
            beforeCols: [['Date_naissance', 'DATE', 'À renommer en Age']],
            check(raw) {
                const m = raw.trim().replace(/;+\s*$/, '').match(/^ALTER\s+TABLE\s+Utilisateur\s+CHANGE\s+Date_naissance\s+Age\s+(?:INT|INTEGER|NUMBER)\s*(?:\(\s*\d+\s*\))?$/i);
                if (!m) return { ok: false, msg: 'Attendu : `ALTER TABLE Utilisateur CHANGE Date_naissance Age INT;`.' };
                return { ok: true, afterCols: [['Age', 'INT', 'RENOMMÉE (CHANGE)']] };
            }
        },
        {
            cat: 'ALTER', diff: 'Débutant',
            prompt: 'Supprime la colonne `Nbr_achat` de la table `Utilisateur` avec `ALTER TABLE ... DROP`.',
            hint: 'Utilise `ALTER TABLE Utilisateur DROP Nbr_achat;` (ou `DROP COLUMN`).',
            solution: 'ALTER TABLE Utilisateur DROP Nbr_achat;',
            beforeDesc: 'Suppression de colonne avec `DROP` (LDD) :',
            beforeCols: [['Nbr_achat', 'INTEGER(2)', 'À supprimer']],
            check(raw) {
                const m = raw.trim().replace(/;+\s*$/, '').match(/^ALTER\s+TABLE\s+Utilisateur\s+DROP(?:\s+COLUMN)?\s+Nbr_achat$/i);
                if (!m) return { ok: false, msg: 'Attendu : `ALTER TABLE Utilisateur DROP Nbr_achat;`.' };
                return { ok: true, afterCols: [['—', 'Colonne Nbr_achat supprimée', 'OK']] };
            }
        },
        {
            cat: 'UPDATE', diff: 'Intermédiaire',
            prompt: 'Augmente de 20 % le `Salaire` (`Salaire * 1.2`) des employés de `\'Nice\'` ayant `Age > 50` dans la table `Employer`.',
            hint: 'Utilise `UPDATE Employer SET Salaire = Salaire * 1.2 WHERE Ville = \'Nice\' AND Age > 50;`.',
            solution: "UPDATE Employer SET Salaire = Salaire * 1.2 WHERE Ville = 'Nice' AND Age > 50;",
            beforeDesc: 'Contenu actuel de la table `Employer` :',
            beforeCols: [['Id', 'INT', 'PRIMARY KEY'], ['Nom', 'VARCHAR', '—'], ['Age', 'INT', '—'], ['Salaire', 'FLOAT', '—'], ['Ville', 'VARCHAR', '—']],
            sampleTable: 'employer',
            check(raw) {
                const n = normSQL(raw);
                const ok = n === normSQL("UPDATE Employer SET Salaire = Salaire * 1.2 WHERE Ville = 'Nice' AND Age > 50")
                    || n === normSQL("UPDATE Employer SET Salaire = Salaire * 1.2 WHERE Age > 50 AND Ville = 'Nice'");
                if (!ok) return { ok: false, msg: 'Utilise `UPDATE Employer SET Salaire = Salaire * 1.2 WHERE Ville = \'Nice\' AND Age > 50;`.' };
                return { ok: true, sqlForSim: raw.trim() };
            }
        }
    ];

    function parseCreateTable(raw, expectedTbl, reqCols, reqPk, reqFks) {
        const clean = raw.trim().replace(/\s+/g, ' ');
        const m = clean.match(/^CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([a-zA-Z0-9_]+)\s*\((.+)\)\s*;?$/i);
        if (!m) return { ok: false, msg: 'Syntaxe attendue : `CREATE TABLE nom_table (colonnes, contraintes);`.' };
        if (m[1].toLowerCase() !== expectedTbl) return { ok: false, msg: `Nom de table attendu : \`${expectedTbl}\` (reçu \`${m[1]}\`).` };
        const defs = [];
        let depth = 0, buf = '';
        for (const ch of m[2]) {
            if (ch === '(') depth++;
            else if (ch === ')') depth--;
            if (ch === ',' && depth === 0) { defs.push(buf.trim()); buf = ''; }
            else buf += ch;
        }
        if (buf.trim()) defs.push(buf.trim());
        const foundCols = new Map(), foundPK = new Set(), foundFK = [];
        for (const d of defs) {
            let cm = d.match(/^(?:CONSTRAINT\s+\w+\s+)?PRIMARY\s+KEY\s*\(([^)]+)\)$/i);
            if (cm) { cm[1].split(',').forEach(c => foundPK.add(c.trim().toLowerCase())); continue; }
            cm = d.match(/^(?:CONSTRAINT\s+\w+\s+)?FOREIGN\s+KEY\s*\(([^)]+)\)\s*REFERENCES\s+([a-zA-Z0-9_]+)\s*\(([^)]+)\)/i);
            if (cm) { foundFK.push({ col: cm[1].trim().toLowerCase(), refTable: cm[2].trim().toLowerCase(), refCol: cm[3].trim().toLowerCase() }); continue; }
            const colMatch = d.match(/^([a-zA-Z0-9_]+)\s+([a-zA-Z]+(?:\s*\([^)]+\))?)(.*)$/i);
            if (colMatch) {
                const cName = colMatch[1].toLowerCase(), cType = colMatch[2].toUpperCase(), rest = colMatch[3].toUpperCase();
                foundCols.set(cName, { orig: colMatch[1], type: cType, rest });
                if (/\bPRIMARY\s+KEY\b/.test(rest)) foundPK.add(cName);
                const inlineRef = rest.match(/REFERENCES\s+([A-Z0-9_]+)\s*\(([^)]+)\)/);
                if (inlineRef) foundFK.push({ col: cName, refTable: inlineRef[1].toLowerCase(), refCol: inlineRef[2].trim().toLowerCase() });
            }
        }
        for (const c of reqCols) if (!foundCols.has(c)) return { ok: false, msg: `Il manque la colonne \`${c}\`.` };
        for (const pk of reqPk) if (!foundPK.has(pk)) return { ok: false, msg: `Clé primaire manquante sur \`${pk}\`.` };
        if (foundPK.size !== reqPk.length) return { ok: false, msg: `Clé primaire attendue uniquement sur : \`${reqPk.join(', ')}\`.` };
        for (const fk of reqFks) if (!foundFK.some(f => f.col === fk.col && f.refTable === fk.refTable && f.refCol === fk.refCol)) return { ok: false, msg: `Clé étrangère manquante : \`FOREIGN KEY (${fk.col}) REFERENCES ${fk.refTable}(${fk.refCol})\`.` };
        const afterCols = reqCols.map(c => {
            const info = foundCols.get(c), tags = [];
            if (foundPK.has(c)) tags.push('PRIMARY KEY');
            if (reqFks.some(f => f.col === c)) tags.push('FOREIGN KEY');
            if (info.rest.includes('NOT NULL')) tags.push('NOT NULL');
            return [info.orig, info.type, tags.join(' · ') || '—'];
        });
        return { ok: true, afterCols };
    }

    let ddlIdx = 0, ddlSolved = false;
    function renderColsTable(target, cols) {
        if (!target) return;
        target.replaceChildren();
        const tbl = document.createElement('table');
        const hr = tbl.createTHead().insertRow();
        ['Colonne', 'Type', 'Contrainte / État'].forEach(h => { const th = document.createElement('th'); th.textContent = h; hr.appendChild(th); });
        const tb = tbl.createTBody();
        cols.forEach(([c, t, k]) => {
            const tr = tb.insertRow();
            [c, t, k].forEach((v, idx) => {
                const td = tr.insertCell();
                td.textContent = v;
                if (idx === 2 && v.includes('PRIMARY')) td.style.color = 'var(--warn)';
                else if (idx === 2 && v.includes('FOREIGN')) td.style.color = 'var(--ind)';
                else if (idx === 2 && (v.includes('AJOUTÉE') || v.includes('MODIFIÉE') || v.includes('NOUVELLE') || v.includes('RENOMMÉE'))) td.style.color = 'var(--ok)';
            });
        });
        target.appendChild(tbl);
    }

    function loadDdlExercise(next = false) {
        const cat = $('ddlCatSel')?.value || 'Toutes';
        const pool = DDL_EXERCISES.map((e, i) => ({ e, i })).filter(x => cat === 'Toutes' || x.e.cat === cat);
        if (!pool.length) return;
        if (next) {
            const curPos = pool.findIndex(x => x.i === ddlIdx);
            ddlIdx = pool[(curPos + 1) % pool.length].i;
        } else {
            ddlIdx = pool[0].i;
        }
        const ex = DDL_EXERCISES[ddlIdx];
        ddlSolved = false;
        if ($('ddlCatPill')) $('ddlCatPill').textContent = ex.cat === 'CREATE' ? 'CREATE TABLE' : (ex.cat === 'ALTER' ? 'ALTER TABLE' : 'UPDATE');
        if ($('ddlDiffPill')) $('ddlDiffPill').textContent = ex.diff;
        renderRichText($('ddlPrompt'), ex.prompt);
        if ($('ddlStatusLbl')) { $('ddlStatusLbl').textContent = 'À exécuter'; $('ddlStatusLbl').style.color = 'var(--tx2)'; }
        if ($('ddlHintBox')) $('ddlHintBox').classList.add('hidden');
        if ($('ddlFbBox')) $('ddlFbBox').classList.add('hidden');
        if ($('ddlEditor')) $('ddlEditor').value = '';
        if ($('ddlStateTag')) { $('ddlStateTag').textContent = 'Avant modification'; $('ddlStateTag').className = 'pill'; }
        renderRichText($('ddlTableDesc'), ex.beforeDesc);
        renderColsTable($('ddlLiveTableWrap'), ex.beforeCols);

        const sampleWrap = $('ddlSampleWrap');
        if (sampleWrap) {
            if (ex.sampleTable && DB_ROWS[ex.sampleTable.toLowerCase()]) {
                sampleWrap.classList.remove('hidden');
                sampleWrap.replaceChildren();
                const tbl = document.createElement('table');
                const rows = DB_ROWS[ex.sampleTable.toLowerCase()], keys = Object.keys(rows[0] || {});
                const hr = tbl.createTHead().insertRow();
                keys.forEach(k => { const th = document.createElement('th'); th.textContent = k; hr.appendChild(th); });
                const tb = tbl.createTBody();
                rows.forEach(r => { const tr = tb.insertRow(); keys.forEach(k => { const td = tr.insertCell(); td.textContent = r[k] == null ? 'NULL' : String(r[k]); }); });
                sampleWrap.appendChild(tbl);
            } else {
                sampleWrap.classList.add('hidden');
            }
        }
    }

    function validateDdlExercise() {
        const ex = DDL_EXERCISES[ddlIdx], raw = $('ddlEditor')?.value || '';
        const box = $('ddlFbBox');
        if (!box) return;
        box.replaceChildren();
        if (!raw.trim()) {
            box.className = 'fb ko';
            const s = document.createElement('strong'); s.style.color = 'var(--ko)'; s.textContent = 'Éditeur vide';
            const p = document.createElement('p'); p.textContent = 'Écris ta requête CREATE TABLE, ALTER TABLE ou UPDATE avant de valider.';
            box.append(s, p); box.classList.remove('hidden'); return;
        }
        const res = ex.check(raw);
        if (!res.ok) {
            stats.tot++; stats.streak = 0; saveStats();
            if ($('ddlStatusLbl')) { $('ddlStatusLbl').textContent = '✗ Erreur'; $('ddlStatusLbl').style.color = 'var(--ko)'; }
            box.className = 'fb ko';
            const s = document.createElement('strong'); s.style.color = 'var(--ko)'; s.textContent = '❌ Structure ou syntaxe incorrecte';
            const p = document.createElement('p'); p.style.marginTop = '5px'; renderRichText(p, res.msg);
            box.append(s, p); box.classList.remove('hidden'); return;
        }
        if (!ddlSolved) { ddlSolved = true; stats.ok++; stats.tot++; stats.streak++; stats.ddlDone++; stats.xp += 25; saveStats(); }
        if ($('ddlStatusLbl')) { $('ddlStatusLbl').textContent = '✓ Exécutée'; $('ddlStatusLbl').style.color = 'var(--ok)'; }
        box.className = 'fb ok';
        const s = document.createElement('strong'); s.style.color = 'var(--ok)'; s.textContent = '✅ Opération exécutée avec succès ! (+25 XP)';
        const p = document.createElement('p'); p.style.marginTop = '5px'; p.textContent = 'Le schéma ou les données de la table ont été mis à jour à droite.';
        const pre = document.createElement('pre'); pre.className = 'sol-pre mono'; renderHighlightedSQL(pre, raw.trim());
        box.append(s, p, pre);
        if (res.afterCols) {
            if ($('ddlStateTag')) { $('ddlStateTag').textContent = '✓ Après exécution'; $('ddlStateTag').className = 'pill ai'; }
            renderColsTable($('ddlLiveTableWrap'), res.afterCols);
        }
        if (res.sqlForSim) renderExpectedResult(box, res.sqlForSim);
        box.classList.remove('hidden');
    }

    /* =====================================================================
       7. MODULE MODÉLISATION MCD -> MLD -> SQL (DDL)
       ===================================================================== */
    const SCENARIOS = [
        {
            id: 'biblio', title: 'Bibliothèque Municipale',
            brief: 'Un `ADHERENT` (`id_adherent`, `nom`, `email`) peut emprunter zéro ou plusieurs `LIVRE`s (`isbn`, `titre`, `annee`). Chaque `LIVRE` est écrit par un et un seul `AUTEUR` (`id_auteur`, `nom_auteur`). Un livre peut être emprunté par plusieurs adhérents avec une `date_emprunt`.',
            mcd: { entities: [{ name: 'ADHERENT', x: 18, y: 20, w: 145, attrs: ['id_adherent', 'nom', 'email'], pk: 'id_adherent' }, { name: 'LIVRE', x: 255, y: 20, w: 145, attrs: ['isbn', 'titre', 'annee'], pk: 'isbn' }, { name: 'AUTEUR', x: 485, y: 20, w: 145, attrs: ['id_auteur', 'nom_auteur'], pk: 'id_auteur' }], assocs: [{ name: 'EMPRUNTER', cx: 208, cy: 132, attr: 'date_emprunt', left: { ent: 0, card: '0,N' }, right: { ent: 1, card: '0,N' } }, { name: 'ECRIRE', cx: 440, cy: 132, attr: '', left: { ent: 1, card: '1,1' }, right: { ent: 2, card: '1,N' } }] },
            questions: [
                { q: 'Quelle est la cardinalité du côté de `LIVRE` dans l\'association `ECRIRE` ?', opts: ['1,1', '0,N', '1,N'], ans: '1,1' },
                { q: 'Quelle table reçoit la clé étrangère `#id_auteur` lors du passage au MLD ?', opts: ['LIVRE', 'AUTEUR', 'Une table ECRIRE'], ans: 'LIVRE' },
                { q: 'L\'association `EMPRUNTER` étant de type `(0,N) — (0,N)`, que devient-elle dans le MLD ?', opts: ['Une table associative EMPRUNTER(#id_adherent, #isbn, date_emprunt)', 'Une colonne dans ADHERENT', 'Elle disparaît'], ans: 'Une table associative EMPRUNTER(#id_adherent, #isbn, date_emprunt)' }
            ],
            mld: [{ tbl: 'AUTEUR', cols: [{ n: 'id_auteur', k: 'pk' }, { n: 'nom_auteur' }] }, { tbl: 'LIVRE', cols: [{ n: 'isbn', k: 'pk' }, { n: 'titre' }, { n: 'annee' }, { n: '#id_auteur', k: 'fk' }] }, { tbl: 'ADHERENT', cols: [{ n: 'id_adherent', k: 'pk' }, { n: 'nom' }, { n: 'email' }] }, { tbl: 'EMPRUNTER', cols: [{ n: '#id_adherent', k: 'pkfk' }, { n: '#isbn', k: 'pkfk' }, { n: 'date_emprunt' }] }],
            ddlTask: 'Écris la requête `CREATE TABLE LIVRE` avec `isbn VARCHAR(20)` en clé primaire, `titre VARCHAR(100) NOT NULL`, `annee INT` et `id_auteur INT` en clé étrangère référençant `AUTEUR(id_auteur)`.',
            ddlTarget: { table: 'livre', pk: ['isbn'], cols: ['isbn', 'titre', 'annee', 'id_auteur'], fks: [{ col: 'id_auteur', refTable: 'auteur', refCol: 'id_auteur' }] },
            ddlSolution: 'CREATE TABLE LIVRE (\n  isbn VARCHAR(20) PRIMARY KEY,\n  titre VARCHAR(100) NOT NULL,\n  annee INT,\n  id_auteur INT,\n  FOREIGN KEY (id_auteur) REFERENCES AUTEUR(id_auteur)\n);'
        },
        {
            id: 'veto', title: 'Clinique Vétérinaire',
            brief: 'Un `PROPRIETAIRE` (`id_prop`, `nom`, `tel`) possède au moins un `ANIMAL` (`id_animal`, `nom_animal`, `espece`). Chaque `ANIMAL` appartient obligatoirement à un seul `PROPRIETAIRE`. Des `CONSULTATION`s (`id_consult`, `date_consult`, `diagnostic`) concernent chacune un animal.',
            mcd: { entities: [{ name: 'PROPRIETAIRE', x: 18, y: 20, w: 150, attrs: ['id_prop', 'nom', 'tel'], pk: 'id_prop' }, { name: 'ANIMAL', x: 255, y: 20, w: 145, attrs: ['id_animal', 'nom_animal', 'espece'], pk: 'id_animal' }, { name: 'CONSULTATION', x: 480, y: 20, w: 155, attrs: ['id_consult', 'date_consult', 'diagnostic'], pk: 'id_consult' }], assocs: [{ name: 'POSSEDER', cx: 210, cy: 132, attr: '', left: { ent: 0, card: '1,N' }, right: { ent: 1, card: '1,1' } }, { name: 'CONCERNER', cx: 440, cy: 132, attr: '', left: { ent: 1, card: '0,N' }, right: { ent: 2, card: '1,1' } }] },
            questions: [
                { q: 'Quelle est la cardinalité du côté de `ANIMAL` dans `POSSEDER` ?', opts: ['1,1', '0,N', '1,N'], ans: '1,1' },
                { q: 'Où migre la clé primaire `id_prop` lors du passage au MLD ?', opts: ['Dans ANIMAL en tant que #id_prop', 'Dans CONSULTATION', 'Dans PROPRIETAIRE uniquement'], ans: 'Dans ANIMAL en tant que #id_prop' },
                { q: 'Dans la relation `(0,N) — (1,1)` entre `ANIMAL` et `CONSULTATION`, quelle table porte `#id_animal` ?', opts: ['CONSULTATION', 'ANIMAL', 'Une table intermédiaire'], ans: 'CONSULTATION' }
            ],
            mld: [{ tbl: 'PROPRIETAIRE', cols: [{ n: 'id_prop', k: 'pk' }, { n: 'nom' }, { n: 'tel' }] }, { tbl: 'ANIMAL', cols: [{ n: 'id_animal', k: 'pk' }, { n: 'nom_animal' }, { n: 'espece' }, { n: '#id_prop', k: 'fk' }] }, { tbl: 'CONSULTATION', cols: [{ n: 'id_consult', k: 'pk' }, { n: 'date_consult' }, { n: 'diagnostic' }, { n: '#id_animal', k: 'fk' }] }],
            ddlTask: 'Écris la requête `CREATE TABLE ANIMAL` avec `id_animal INT` en clé primaire, `nom_animal VARCHAR(60) NOT NULL`, `espece VARCHAR(40)` et `id_prop INT` en clé étrangère vers `PROPRIETAIRE(id_prop)`.',
            ddlTarget: { table: 'animal', pk: ['id_animal'], cols: ['id_animal', 'nom_animal', 'espece', 'id_prop'], fks: [{ col: 'id_prop', refTable: 'proprietaire', refCol: 'id_prop' }] },
            ddlSolution: 'CREATE TABLE ANIMAL (\n  id_animal INT PRIMARY KEY,\n  nom_animal VARCHAR(60) NOT NULL,\n  espece VARCHAR(40),\n  id_prop INT,\n  FOREIGN KEY (id_prop) REFERENCES PROPRIETAIRE(id_prop)\n);'
        },
        {
            id: 'shop', title: 'Boutique E-Commerce',
            brief: 'Un `CLIENT` (`id_client`, `nom`, `ville`) passe zéro ou plusieurs `COMMANDE`s (`id_cmd`, `date_cmd`, `statut`). Une `COMMANDE` appartient à un seul `CLIENT` et contient plusieurs `PRODUIT`s (`id_prod`, `libelle`, `prix`) avec une `quantite` commandée.',
            mcd: { entities: [{ name: 'CLIENT', x: 18, y: 20, w: 145, attrs: ['id_client', 'nom', 'ville'], pk: 'id_client' }, { name: 'COMMANDE', x: 255, y: 20, w: 145, attrs: ['id_cmd', 'date_cmd', 'statut'], pk: 'id_cmd' }, { name: 'PRODUIT', x: 485, y: 20, w: 145, attrs: ['id_prod', 'libelle', 'prix'], pk: 'id_prod' }], assocs: [{ name: 'PASSER', cx: 208, cy: 132, attr: '', left: { ent: 0, card: '0,N' }, right: { ent: 1, card: '1,1' } }, { name: 'CONTENIR', cx: 440, cy: 132, attr: 'quantite', left: { ent: 1, card: '1,N' }, right: { ent: 2, card: '0,N' } }] },
            questions: [
                { q: 'Quelle table reçoit la clé étrangère `#id_client` ?', opts: ['COMMANDE', 'CLIENT', 'PRODUIT'], ans: 'COMMANDE' },
                { q: 'Que produit l\'association `CONTENIR` `(1,N) — (0,N)` portant l\'attribut `quantite` ?', opts: ['Une table associative CONTENIR(#id_cmd, #id_prod, quantite)', 'Une colonne quantite dans PRODUIT', 'Une colonne id_prod dans CLIENT'], ans: 'Une table associative CONTENIR(#id_cmd, #id_prod, quantite)' },
                { q: 'Quelle est la clé primaire de la table associative `CONTENIR` ?', opts: ['La paire composée (#id_cmd, #id_prod)', 'Uniquement quantite', 'Uniquement id_prod'], ans: 'La paire composée (#id_cmd, #id_prod)' }
            ],
            mld: [{ tbl: 'CLIENT', cols: [{ n: 'id_client', k: 'pk' }, { n: 'nom' }, { n: 'ville' }] }, { tbl: 'COMMANDE', cols: [{ n: 'id_cmd', k: 'pk' }, { n: 'date_cmd' }, { n: 'statut' }, { n: '#id_client', k: 'fk' }] }, { tbl: 'PRODUIT', cols: [{ n: 'id_prod', k: 'pk' }, { n: 'libelle' }, { n: 'prix' }] }, { tbl: 'CONTENIR', cols: [{ n: '#id_cmd', k: 'pkfk' }, { n: '#id_prod', k: 'pkfk' }, { n: 'quantite' }] }],
            ddlTask: 'Écris la requête `CREATE TABLE CONTENIR` avec `id_cmd INT`, `id_prod INT`, `quantite INT NOT NULL`, la clé primaire composée `PRIMARY KEY (id_cmd, id_prod)` et les deux clés étrangères vers `COMMANDE(id_cmd)` et `PRODUIT(id_prod)`.',
            ddlTarget: { table: 'contenir', pk: ['id_cmd', 'id_prod'], cols: ['id_cmd', 'id_prod', 'quantite'], fks: [{ col: 'id_cmd', refTable: 'commande', refCol: 'id_cmd' }, { col: 'id_prod', refTable: 'produit', refCol: 'id_prod' }] },
            ddlSolution: 'CREATE TABLE CONTENIR (\n  id_cmd INT,\n  id_prod INT,\n  quantite INT NOT NULL,\n  PRIMARY KEY (id_cmd, id_prod),\n  FOREIGN KEY (id_cmd) REFERENCES COMMANDE(id_cmd),\n  FOREIGN KEY (id_prod) REFERENCES PRODUIT(id_prod)\n);'
        }
    ];

    let mState = { idx: 0, step: 1, answers: {}, mcdValidated: false, ddlDone: false };
    const svgEl = (tag, attrs = {}) => {
        const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
        for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
        return el;
    };

    function renderMCDSVG(sc) {
        const box = $('mcdSvgBox');
        if (!box) return;
        box.replaceChildren();
        const svg = svgEl('svg', { viewBox: '0 0 650 185', role: 'img', 'aria-label': `Diagramme MCD ${sc.title}` });
        const ents = sc.mcd.entities;
        sc.mcd.assocs.forEach(a => {
            const eL = ents[a.left.ent], eR = ents[a.right.ent], x1 = eL.x + eL.w / 2, y1 = eL.y + 84, x2 = eR.x + eR.w / 2, y2 = eR.y + 84;
            svg.appendChild(svgEl('line', { x1, y1, x2: a.cx, y2: a.cy, stroke: 'var(--bd-hi)', 'stroke-width': 2 }));
            svg.appendChild(svgEl('line', { x1: a.cx, y1: a.cy, x2, y2, stroke: 'var(--bd-hi)', 'stroke-width': 2 }));
            const tL = svgEl('text', { x: (x1 + a.cx) / 2 - 14, y: (y1 + a.cy) / 2 + 4, fill: 'var(--warn)', 'font-size': 11, 'font-family': 'var(--mono)', 'font-weight': 700 }); tL.textContent = `(${a.left.card})`;
            const tR = svgEl('text', { x: (x2 + a.cx) / 2 + 6, y: (y2 + a.cy) / 2 + 4, fill: 'var(--warn)', 'font-size': 11, 'font-family': 'var(--mono)', 'font-weight': 700 }); tR.textContent = `(${a.right.card})`;
            svg.append(tL, tR);
            svg.appendChild(svgEl('rect', { x: a.cx - 48, y: a.cy - 17, width: 96, height: 34, rx: 17, fill: 'var(--elev)', stroke: 'var(--ind)', 'stroke-width': 1.8 }));
            const lbl = svgEl('text', { x: a.cx, y: a.cy + 4, 'text-anchor': 'middle', fill: 'var(--tx)', 'font-size': 10.5, 'font-family': 'var(--mono)', 'font-weight': 700 }); lbl.textContent = a.name; svg.appendChild(lbl);
            if (a.attr) { const sub = svgEl('text', { x: a.cx, y: a.cy + 30, 'text-anchor': 'middle', fill: 'var(--ok)', 'font-size': 10, 'font-family': 'var(--mono)' }); sub.textContent = a.attr; svg.appendChild(sub); }
        });
        ents.forEach(e => {
            svg.appendChild(svgEl('rect', { x: e.x, y: e.y, width: e.w, height: 84, rx: 8, fill: 'var(--surface)', stroke: 'var(--sky)', 'stroke-width': 1.8 }));
            svg.appendChild(svgEl('line', { x1: e.x, y1: e.y + 24, x2: e.x + e.w, y2: e.y + 24, stroke: 'var(--sky)', 'stroke-width': 1.2 }));
            const head = svgEl('text', { x: e.x + e.w / 2, y: e.y + 16, 'text-anchor': 'middle', fill: 'var(--sky)', 'font-size': 11.5, 'font-family': 'var(--mono)', 'font-weight': 700 }); head.textContent = e.name; svg.appendChild(head);
            e.attrs.forEach((at, i) => {
                const t = svgEl('text', { x: e.x + 10, y: e.y + 41 + i * 16, fill: at === e.pk ? 'var(--warn)' : 'var(--tx)', 'font-size': 11, 'font-family': 'var(--mono)', 'font-weight': at === e.pk ? 700 : 400, 'text-decoration': at === e.pk ? 'underline' : 'none' });
                t.textContent = at; svg.appendChild(t);
            });
        });
        box.appendChild(svg);
    }

    function showModelFeedback(type, title, msg, sqlText = '', schemaCols = null) {
        const box = $('mFbBox');
        if (!box) return;
        box.replaceChildren();
        box.className = `fb ${type}`;
        const strong = document.createElement('strong');
        strong.style.color = type === 'ok' ? 'var(--ok)' : (type === 'ko' ? 'var(--ko)' : 'var(--sky)');
        strong.textContent = title;
        const p = document.createElement('p');
        p.style.marginTop = '5px';
        renderRichText(p, msg);
        box.append(strong, p);
        if (sqlText) { const pre = document.createElement('pre'); pre.className = 'sol-pre mono'; renderHighlightedSQL(pre, sqlText); box.appendChild(pre); }
        if (schemaCols) { const wrap = document.createElement('div'); wrap.className = 'tbl-wrap'; wrap.style.marginTop = '10px'; renderColsTable(wrap, schemaCols); box.appendChild(wrap); }
        box.classList.remove('hidden');
    }

    function renderModelStep() {
        const sc = SCENARIOS[mState.idx];
        if ($('mThemeTag')) $('mThemeTag').textContent = sc.title;
        renderRichText($('mBrief'), sc.brief);
        renderMCDSVG(sc);
        ['st1', 'st2', 'st3'].forEach((id, i) => {
            if ($(id)) $(id).className = 'step-pill' + (mState.step === i + 1 ? ' active' : (mState.step > i + 1 ? ' done' : ''));
        });
        const box = $('mStepContainer');
        if (!box) return;
        box.replaceChildren();

        if (mState.step === 1) {
            sc.questions.forEach((item, qi) => {
                const card = document.createElement('div'); card.className = 'card-q';
                const qTxt = document.createElement('div'); qTxt.style.fontSize = '.88rem'; renderRichText(qTxt, `${qi + 1}. ${item.q}`);
                const row = document.createElement('div'); row.className = 'opt-row';
                item.opts.forEach(opt => {
                    const btn = document.createElement('button'); btn.type = 'button';
                    btn.className = 'opt-btn' + (mState.answers[qi] === opt ? ' sel' : '');
                    btn.textContent = opt;
                    btn.onclick = () => { mState.answers[qi] = opt; renderModelStep(); };
                    row.appendChild(btn);
                });
                card.append(qTxt, row); box.appendChild(card);
            });
            const act = document.createElement('button'); act.type = 'button'; act.className = 'btn btn-ok'; act.textContent = 'Vérifier le MCD & passer au MLD →';
            act.onclick = () => {
                if (Object.keys(mState.answers).length < sc.questions.length) return showModelFeedback('ko', 'Questions incomplètes', 'Réponds aux 3 questions avant de continuer.');
                if (!sc.questions.every((it, idx) => mState.answers[idx] === it.ans)) return showModelFeedback('ko', '❌ Erreur de modélisation', 'Relis les cardinalités : côté `(1,1)` l\'entité absorbe `#FK`, tandis que `(0,N) — (0,N)` crée une table associative.');
                if (!mState.mcdValidated) { mState.mcdValidated = true; stats.mcdDone++; stats.xp += 20; saveStats(); }
                mState.step = 2; showModelFeedback('ok', '✅ MCD validé ! (+20 XP)', 'Voici le Modèle Logique de Données (MLD) généré.'); renderModelStep();
            };
            box.appendChild(act);
        } else if (mState.step === 2) {
            const intro = document.createElement('p'); intro.style.cssText = 'font-size:.85rem;color:var(--tx2);margin-bottom:10px;';
            renderRichText(intro, 'Tables relationnelles obtenues (`PK` soulignée, `#FK` en indigo) :'); box.appendChild(intro);
            sc.mld.forEach(t => {
                const line = document.createElement('div'); line.className = 'mld-line';
                const b = document.createElement('strong'); b.style.color = 'var(--sky)'; b.textContent = `${t.tbl} (`; line.appendChild(b);
                t.cols.forEach((c, idx) => {
                    const sp = document.createElement('span'); sp.textContent = c.n;
                    if (c.k === 'pk') sp.className = 'pk-u'; else if (c.k === 'fk') sp.className = 'fk-t'; else if (c.k === 'pkfk') sp.className = 'pk-u fk-t';
                    line.appendChild(sp);
                    if (idx < t.cols.length - 1) line.appendChild(document.createTextNode(', '));
                });
                line.appendChild(document.createTextNode(')')); box.appendChild(line);
            });
            const row = document.createElement('div'); row.className = 'row';
            const back = document.createElement('button'); back.type = 'button'; back.className = 'btn'; back.textContent = '← Retour MCD'; back.onclick = () => { mState.step = 1; $('mFbBox')?.classList.add('hidden'); renderModelStep(); };
            const next = document.createElement('button'); next.type = 'button'; next.className = 'btn btn-primary'; next.textContent = 'Passer à CREATE TABLE →'; next.onclick = () => { mState.step = 3; $('mFbBox')?.classList.add('hidden'); renderModelStep(); };
            row.append(back, next); box.appendChild(row);
        } else {
            const task = document.createElement('div'); task.className = 'card-q'; renderRichText(task, sc.ddlTask);
            const ddlEd = document.createElement('textarea'); ddlEd.maxLength = 700; ddlEd.spellcheck = false; ddlEd.placeholder = 'CREATE TABLE ... (\n  ...\n);';
            const row = document.createElement('div'); row.className = 'row'; row.style.marginTop = '10px';
            const bCheck = document.createElement('button'); bCheck.type = 'button'; bCheck.className = 'btn btn-ok'; bCheck.textContent = 'Valider le CREATE TABLE';
            bCheck.onclick = () => {
                const res = parseCreateTable(ddlEd.value, sc.ddlTarget.table, sc.ddlTarget.cols, sc.ddlTarget.pk, sc.ddlTarget.fks);
                if (!res.ok) return showModelFeedback('ko', '❌ Contrainte SQL incorrecte', res.msg);
                if (!mState.ddlDone) { mState.ddlDone = true; stats.ddlDone++; stats.xp += 35; saveStats(); }
                showModelFeedback('ok', '🎉 Table créée ! (+35 XP)', 'Toutes les clés primaires et étrangères sont valides.', ddlEd.value.trim(), res.afterCols);
            };
            const bSol = document.createElement('button'); bSol.type = 'button'; bSol.className = 'btn'; bSol.textContent = 'Afficher la solution';
            bSol.onclick = () => showModelFeedback('info', '📘 Script DDL de référence', 'Vérifie la syntaxe `PRIMARY KEY` et `FOREIGN KEY (...) REFERENCES ...(...)`.', sc.ddlSolution);
            const bBack = document.createElement('button'); bBack.type = 'button'; bBack.className = 'btn'; bBack.textContent = '← Voir MLD';
            bBack.onclick = () => { mState.step = 2; $('mFbBox')?.classList.add('hidden'); renderModelStep(); };
            row.append(bCheck, bSol, bBack); box.append(task, ddlEd, row);
        }
    }

    function loadScenario(index) {
        mState = { idx: index % SCENARIOS.length, step: 1, answers: {}, mcdValidated: false, ddlDone: false };
        if ($('scenarioSel')) $('scenarioSel').value = String(mState.idx);
        if ($('mFbBox')) $('mFbBox').classList.add('hidden');
        renderModelStep();
    }

    /* =====================================================================
       8. SIMULATEUR WAMPSERVER / PHPMYADMIN EN TEMPS RÉEL
       ===================================================================== */
    let wampState = {
        dbs: {
            cours_sql: DATASET_PACKS.cours.getWampDb(),
            universite_lab: DATASET_PACKS.universite.getWampDb(),
            logistique_lab: DATASET_PACKS.logistique.getWampDb()
        },
        activeDb: 'cours_sql',
        activeTbl: 'Employer',
        pmaTab: 'overview',
        builderTableName: 'Projet_Tache',
        builderCols: [
            { name: 'id_tache', type: 'INT', len: '', pk: true, ai: true, fk: '' },
            { name: 'titre', type: 'VARCHAR', len: '120', pk: false, ai: false, fk: '' },
            { name: 'statut', type: 'VARCHAR', len: '30', pk: false, ai: false, fk: '' }
        ]
    };

    function loadWampState() {
        try {
            const raw = JSON.parse(localStorage.getItem(WAMP_STORAGE) || 'null');
            if (raw && raw.dbs && typeof raw.dbs === 'object' && Object.keys(raw.dbs).length) {
                wampState.dbs = raw.dbs;
                wampState.activeDb = wampState.dbs[raw.activeDb] ? raw.activeDb : Object.keys(wampState.dbs)[0];
                const tbls = Object.keys(wampState.dbs[wampState.activeDb] || {});
                wampState.activeTbl = tbls.includes(raw.activeTbl) ? raw.activeTbl : (tbls[0] || '');
            }
        } catch (_) {}
    }

    function saveWampState() {
        try {
            localStorage.setItem(WAMP_STORAGE, JSON.stringify({
                dbs: wampState.dbs,
                activeDb: wampState.activeDb,
                activeTbl: wampState.activeTbl
            }));
        } catch (_) {}
    }

    function syncSchemaMetaFromWampDb(dbObj) {
        const nextMeta = Object.entries(dbObj || {}).map(([tName, tDef], idx) => {
            const cls = ['c-cap', 'c-mes', 'c-mnd'][idx % 3];
            const pks = (tDef.cols || []).filter(c => c.pk).map(c => c.name);
            const fks = (tDef.cols || []).filter(c => c.fk).map(c => c.name);
            const sig = (tDef.cols || []).map(c => `${c.name} (${c.len ? `${c.type}(${c.len})` : c.type})`).join(', ');
            return {
                name: tName,
                cls,
                pk: pks.length ? `PK: ${pks.join(', ')}` : 'PK: —',
                fk: fks.length ? `FK: ${fks.join(', ')}` : '',
                sig
            };
        });
        SCHEMA_META = nextMeta.length ? nextMeta : DEFAULT_SCHEMA_META.map(m => ({ ...m }));
        buildSchemaUI();
    }

    function syncCurrentWampToEngine({ openSqlTab = false, announce = false } = {}) {
        const dbObj = wampState.dbs[wampState.activeDb] || {};
        const nextRows = {};
        for (const [tName, tDef] of Object.entries(dbObj)) {
            nextRows[tName.toLowerCase()] = (tDef.rows || []).map(r => ({ ...r }));
        }
        replaceDbRowsWith(nextRows);
        syncSchemaMetaFromWampDb(dbObj);
        if ($('restoreDbBtn')) $('restoreDbBtn').classList.toggle('hidden', wampState.activeDb === 'cours_sql' && activePackKey === 'cours');
        if (openSqlTab) {
            switchTab('sql');
            const firstTbl = Object.keys(dbObj)[0];
            if (firstTbl && $('editor') && !$('editor').value.trim()) $('editor').value = `SELECT * FROM ${firstTbl};`;
        }
        if (announce && openSqlTab) {
            showFeedback('info', `🔗 Base Wamp « ${wampState.activeDb} » active en temps réel`, 'Les tables et lignes de WampServer sont synchronisées avec le moteur SQL.');
        }
    }

    function showPmaFeedback(type, title, msg, sqlText = '') {
        const box = $('pmaFeedback');
        if (!box) return;
        box.replaceChildren();
        box.className = `fb ${type}`;
        const st = document.createElement('strong');
        st.style.color = type === 'ok' ? 'var(--ok)' : (type === 'ko' ? 'var(--ko)' : 'var(--sky)');
        st.textContent = title;
        const p = document.createElement('p');
        p.style.marginTop = '4px';
        renderRichText(p, msg);
        box.append(st, p);
        if (sqlText) {
            const pre = document.createElement('pre');
            pre.className = 'sol-pre mono';
            renderHighlightedSQL(pre, sqlText);
            box.appendChild(pre);
        }
        box.classList.remove('hidden');
    }

    function sanitizeIdent(raw) {
        return String(raw || '').trim().replace(/[^a-zA-Z0-9_]/g, '').slice(0, 32);
    }

    function getAllFkTargets(dbObj, excludeTbl = '') {
        const out = [''];
        for (const [tName, tDef] of Object.entries(dbObj || {})) {
            if (tName === excludeTbl) continue;
            (tDef.cols || []).filter(c => c.pk).forEach(c => out.push(`${tName}.${c.name}`));
        }
        return out;
    }

    function buildCreateSqlFromBuilder(dbObj) {
        const tName = sanitizeIdent(wampState.builderTableName) || 'NouvelleTable';
        const validCols = wampState.builderCols.filter(c => sanitizeIdent(c.name));
        if (!validCols.length) return `CREATE TABLE ${tName} (\n  id INT PRIMARY KEY\n);`;
        const lines = validCols.map(c => {
            const cn = sanitizeIdent(c.name);
            const tp = c.len && ['VARCHAR', 'CHAR', 'INT'].includes(c.type) ? `${c.type}(${sanitizeIdent(c.len)})` : c.type;
            return `  ${cn} ${tp}${c.ai ? ' AUTO_INCREMENT' : ''}`;
        });
        const pks = validCols.filter(c => c.pk).map(c => sanitizeIdent(c.name));
        if (pks.length) lines.push(`  PRIMARY KEY (${pks.join(', ')})`);
        const validTargets = new Set(getAllFkTargets(dbObj).filter(Boolean));
        validCols.filter(c => c.fk && validTargets.has(c.fk)).forEach(c => {
            const [rt, rc] = c.fk.split('.');
            lines.push(`  FOREIGN KEY (${sanitizeIdent(c.name)}) REFERENCES ${rt}(${rc})`);
        });
        return `CREATE TABLE ${tName} (\n${lines.join(',\n')}\n);`;
    }

    function renderWampTree() {
        const tree = $('pmaTree');
        if (!tree) return;
        tree.replaceChildren();
        const dbNames = Object.keys(wampState.dbs);
        if ($('wampDbCount')) $('wampDbCount').textContent = String(dbNames.length);
        if ($('sbWampDbLbl')) $('sbWampDbLbl').textContent = wampState.activeDb;
        if ($('pmaActiveDbPill')) $('pmaActiveDbPill').textContent = `BDD: ${wampState.activeDb}`;
        if ($('dropDbBtn')) $('dropDbBtn').classList.toggle('hidden', wampState.activeDb === 'cours_sql');

        if ($('pmaActiveTblPill')) {
            if (wampState.activeTbl && wampState.dbs[wampState.activeDb]?.[wampState.activeTbl]) {
                $('pmaActiveTblPill').textContent = `Table: ${wampState.activeTbl}`;
                $('pmaActiveTblPill').classList.remove('hidden');
            } else {
                $('pmaActiveTblPill').classList.add('hidden');
            }
        }

        dbNames.forEach(dbName => {
            const isCurDb = dbName === wampState.activeDb;
            const dbRow = document.createElement('div');
            dbRow.className = `pma-tree-item ${isCurDb ? 'active' : ''}`;
            const left = document.createElement('span');
            left.textContent = `${isCurDb ? '📂' : '📁'} ${dbName}`;
            const cnt = document.createElement('span');
            cnt.className = 'soon-tag';
            cnt.textContent = `${Object.keys(wampState.dbs[dbName]).length} tbl`;
            dbRow.append(left, cnt);
            dbRow.onclick = () => {
                wampState.activeDb = dbName;
                const tList = Object.keys(wampState.dbs[dbName]);
                wampState.activeTbl = tList[0] || '';
                $('pmaFeedback')?.classList.add('hidden');
                saveWampState();
                syncCurrentWampToEngine({ openSqlTab: false, announce: false });
                renderWampAll();
            };
            tree.appendChild(dbRow);

            if (isCurDb) {
                const sub = document.createElement('div');
                sub.className = 'pma-sub';
                const tNames = Object.keys(wampState.dbs[dbName]);
                if (!tNames.length) {
                    const empty = document.createElement('span');
                    empty.style.cssText = 'font-size:.73rem;color:var(--tx2);padding:3px 6px;';
                    empty.textContent = '(Aucune table)';
                    sub.appendChild(empty);
                }
                tNames.forEach(tName => {
                    const tRow = document.createElement('div');
                    tRow.className = `pma-tree-item ${wampState.activeTbl === tName ? 'active' : ''}`;
                    const tl = document.createElement('span');
                    tl.textContent = `📄 ${tName}`;
                    const rc = document.createElement('span');
                    rc.style.fontSize = '.68rem';
                    rc.textContent = `(${wampState.dbs[dbName][tName].rows.length})`;
                    tRow.append(tl, rc);
                    tRow.onclick = () => {
                        wampState.activeTbl = tName;
                        if (wampState.pmaTab === 'overview') wampState.pmaTab = 'browse';
                        $('pmaFeedback')?.classList.add('hidden');
                        saveWampState();
                        renderWampAll();
                    };
                    sub.appendChild(tRow);
                });
                tree.appendChild(sub);
            }
        });
    }

    function executeWampSql(rawSql) {
        const clean = rawSql.trim().replace(/;+\s*$/, '');
        if (!clean) return showPmaFeedback('ko', 'Console vide', 'Saisis une requête SQL (`CREATE DATABASE`, `CREATE TABLE`, `ALTER TABLE`, `INSERT INTO`, `UPDATE`, `DELETE`, `SELECT`, `DROP TABLE`).');
        const dbObj = wampState.dbs[wampState.activeDb];

        let m = clean.match(/^CREATE\s+DATABASE\s+(?:IF\s+NOT\s+EXISTS\s+)?([a-zA-Z0-9_]+)$/i);
        if (m) {
            const name = sanitizeIdent(m[1]);
            if (!name) return showPmaFeedback('ko', 'Nom invalide', 'Utilise uniquement lettres, chiffres et underscores.');
            if (wampState.dbs[name]) return showPmaFeedback('ko', 'Base existante', `La base \`${name}\` existe déjà sur localhost.`);
            wampState.dbs[name] = {};
            wampState.activeDb = name;
            wampState.activeTbl = '';
            stats.xp += 15; saveStats();
            saveWampState();
            syncCurrentWampToEngine();
            renderWampAll();
            return showPmaFeedback('ok', '✅ Base de données créée (+15 XP)', `Base \`${name}\` créée et sélectionnée en temps réel dans WampServer.`, `CREATE DATABASE ${name};`);
        }

        m = clean.match(/^DROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?([a-zA-Z0-9_]+)$/i);
        if (m) {
            const t = Object.keys(dbObj).find(k => k.toLowerCase() === m[1].toLowerCase());
            if (!t) return showPmaFeedback('ko', 'Table introuvable', `La table \`${m[1]}\` n'existe pas dans \`${wampState.activeDb}\`.`);
            delete dbObj[t];
            wampState.activeTbl = Object.keys(dbObj)[0] || '';
            saveWampState();
            syncCurrentWampToEngine();
            renderWampAll();
            return showPmaFeedback('ok', '🗑️ Table supprimée', `La table \`${t}\` a été supprimée de \`${wampState.activeDb}\`.`, clean + ';');
        }

        m = clean.match(/^CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([a-zA-Z0-9_]+)\s*\((.+)\)$/is);
        if (m) {
            const tName = sanitizeIdent(m[1]);
            if (!tName) return showPmaFeedback('ko', 'Nom de table invalide', 'Nom de table non valide.');
            if (dbObj[tName]) return showPmaFeedback('ko', 'Table existante', `La table \`${tName}\` existe déjà dans \`${wampState.activeDb}\`.`);
            const defs = [];
            let depth = 0, buf = '';
            for (const ch of m[2]) {
                if (ch === '(') depth++;
                else if (ch === ')') depth--;
                if (ch === ',' && depth === 0) { defs.push(buf.trim()); buf = ''; }
                else buf += ch;
            }
            if (buf.trim()) defs.push(buf.trim());
            const cols = [], pkSet = new Set(), fkMap = new Map();
            for (const d of defs) {
                let cm = d.match(/^(?:CONSTRAINT\s+\w+\s+)?PRIMARY\s+KEY\s*\(([^)]+)\)$/i);
                if (cm) { cm[1].split(',').forEach(c => pkSet.add(c.trim().toLowerCase())); continue; }
                cm = d.match(/^(?:CONSTRAINT\s+\w+\s+)?FOREIGN\s+KEY\s*\(([^)]+)\)\s*REFERENCES\s+([a-zA-Z0-9_]+)\s*\(([^)]+)\)/i);
                if (cm) { fkMap.set(cm[1].trim().toLowerCase(), `${cm[2].trim()}.${cm[3].trim()}`); continue; }
                const colM = d.match(/^([a-zA-Z0-9_]+)\s+([a-zA-Z]+)(?:\s*\(([^)]+)\))?(.*)$/i);
                if (colM) {
                    const cName = sanitizeIdent(colM[1]), cType = colM[2].toUpperCase(), cLen = colM[3] || '', rest = colM[4].toUpperCase();
                    if (/\bPRIMARY\s+KEY\b/.test(rest)) pkSet.add(cName.toLowerCase());
                    const refM = rest.match(/REFERENCES\s+([A-Z0-9_]+)\s*\(([^)]+)\)/);
                    if (refM) fkMap.set(cName.toLowerCase(), `${refM[1].toLowerCase()}.${refM[2].trim()}`);
                    cols.push({ name: cName, type: cType, len: cLen, pk: false, ai: /\bAUTO_INCREMENT\b/.test(rest), fk: '' });
                }
            }
            if (!cols.length) return showPmaFeedback('ko', 'Aucune colonne détectée', 'Définis au moins une colonne dans `CREATE TABLE`.');
            cols.forEach(c => {
                if (pkSet.has(c.name.toLowerCase())) c.pk = true;
                if (fkMap.has(c.name.toLowerCase())) c.fk = fkMap.get(c.name.toLowerCase());
            });
            dbObj[tName] = { cols, rows: [] };
            wampState.activeTbl = tName;
            wampState.pmaTab = 'structure';
            stats.xp += 20; saveStats();
            saveWampState();
            syncCurrentWampToEngine();
            renderWampAll();
            return showPmaFeedback('ok', '✅ Table créée en temps réel (+20 XP)', `Table \`${tName}\` (${cols.length} colonnes) créée dans \`${wampState.activeDb}\`.`, clean + ';');
        }

        m = clean.match(/^ALTER\s+TABLE\s+([a-zA-Z0-9_]+)\s+ADD(?:\s+COLUMN)?\s+([a-zA-Z0-9_]+)\s+([a-zA-Z]+)(?:\s*\(([^)]+)\))?/i);
        if (m) {
            const t = Object.keys(dbObj).find(k => k.toLowerCase() === m[1].toLowerCase());
            if (!t) return showPmaFeedback('ko', 'Table introuvable', `Table \`${m[1]}\` absente.`);
            const cName = sanitizeIdent(m[2]);
            dbObj[t].cols.push({ name: cName, type: m[3].toUpperCase(), len: m[4] || '', pk: false, ai: false, fk: '' });
            dbObj[t].rows.forEach(r => { r[cName] = null; });
            saveWampState(); syncCurrentWampToEngine(); renderWampAll();
            return showPmaFeedback('ok', '✅ Colonne ajoutée', `Colonne \`${cName}\` ajoutée à \`${t}\`.`, clean + ';');
        }

        m = clean.match(/^INSERT\s+INTO\s+([a-zA-Z0-9_]+)\s*\(([^)]+)\)\s*VALUES\s*\((.+)\)$/is);
        if (m) {
            const t = Object.keys(dbObj).find(k => k.toLowerCase() === m[1].toLowerCase());
            if (!t) return showPmaFeedback('ko', 'Table introuvable', `Table \`${m[1]}\` absente.`);
            const cols = splitTopLevel(m[2], ',').map(s => s.trim()), vals = splitTopLevel(m[3], ',').map(parseLit);
            const rowObj = {};
            dbObj[t].cols.forEach(c => {
                if (c.ai) {
                    const maxId = dbObj[t].rows.reduce((mx, r) => Math.max(mx, Number(r[c.name]) || 0), 0);
                    rowObj[c.name] = maxId + 1;
                } else rowObj[c.name] = null;
            });
            cols.forEach((colIn, i) => {
                const realCol = dbObj[t].cols.find(c => c.name.toLowerCase() === colIn.toLowerCase());
                if (realCol) rowObj[realCol.name] = vals[i] ?? null;
            });

            for (const c of dbObj[t].cols) {
                if (c.fk && c.fk.includes('.') && rowObj[c.name] != null) {
                    const [refTblName, refColName] = c.fk.split('.');
                    const refTbl = Object.entries(dbObj).find(([k]) => k.toLowerCase() === refTblName.toLowerCase())?.[1];
                    if (refTbl && refTbl.rows.length > 0) {
                        const exists = refTbl.rows.some(rr => String(rr[refColName]) === String(rowObj[c.name]));
                        if (!exists) {
                            return showPmaFeedback('ko', '🔗 Violation de clé étrangère (FK)', `La valeur \`${rowObj[c.name]}\` pour \`${c.name}\` n'existe pas dans \`${refTblName}.${refColName}\`.`);
                        }
                    }
                }
            }

            dbObj[t].rows.push(rowObj);
            wampState.activeTbl = t;
            saveWampState(); syncCurrentWampToEngine(); renderWampAll();
            return showPmaFeedback('ok', '✅ 1 ligne insérée en temps réel', `Enregistrement ajouté dans \`${t}\`.`, clean + ';');
        }

        m = clean.match(/^UPDATE\s+([a-zA-Z0-9_]+)\s+SET\s+(.+?)(?:\s+WHERE\s+(.+))?$/is);
        if (m) {
            const t = Object.keys(dbObj).find(k => k.toLowerCase() === m[1].toLowerCase());
            if (!t) return showPmaFeedback('ko', 'Table introuvable', `Table \`${m[1]}\` absente.`);
            const sets = splitTopLevel(m[2], ',').map(p => {
                const eqIdx = p.indexOf('=');
                return eqIdx > 0 ? [p.slice(0, eqIdx).trim(), p.slice(eqIdx + 1).trim()] : null;
            }).filter(Boolean);
            let n = 0;
            dbObj[t].rows.forEach(r => {
                if (!m[3] || matchWhere(r, m[3])) {
                    sets.forEach(([k, expr]) => {
                        const rc = dbObj[t].cols.find(c => c.name.toLowerCase() === k.toLowerCase());
                        if (!rc) return;
                        const arith = expr.match(/^([a-zA-Z0-9_.]+)\s*([+\-*/])\s*(-?\d+(?:\.\d+)?)$/);
                        if (arith && typeof r[rc.name] === 'number') {
                            const rhs = Number(arith[3]), base = Number(r[rc.name]);
                            let next = base;
                            if (arith[2] === '+') next = base + rhs;
                            else if (arith[2] === '-') next = base - rhs;
                            else if (arith[2] === '*') next = base * rhs;
                            else if (arith[2] === '/' && rhs !== 0) next = base / rhs;
                            r[rc.name] = Math.round(next * 100) / 100;
                        } else {
                            r[rc.name] = parseLit(expr);
                        }
                    });
                    n++;
                }
            });
            saveWampState(); syncCurrentWampToEngine(); renderWampAll();
            return showPmaFeedback('ok', `✅ ${n} ligne(s) modifiée(s)`, `Table \`${t}\` mise à jour en temps réel.`, clean + ';');
        }

        m = clean.match(/^DELETE\s+FROM\s+([a-zA-Z0-9_]+)(?:\s+WHERE\s+(.+))?$/i);
        if (m) {
            const t = Object.keys(dbObj).find(k => k.toLowerCase() === m[1].toLowerCase());
            if (!t) return showPmaFeedback('ko', 'Table introuvable', `Table \`${m[1]}\` absente.`);
            const before = dbObj[t].rows.length;
            dbObj[t].rows = m[2] ? dbObj[t].rows.filter(r => !matchWhere(r, m[2])) : [];
            saveWampState(); syncCurrentWampToEngine(); renderWampAll();
            return showPmaFeedback('ok', `✅ ${before - dbObj[t].rows.length} ligne(s) supprimée(s)`, `Table \`${t}\` actualisée en temps réel.`, clean + ';');
        }

        if (/^SELECT\b/i.test(clean)) {
            const backup = { ...DB_ROWS };
            for (const [k, v] of Object.entries(dbObj)) DB_ROWS[k.toLowerCase()] = v.rows;
            try {
                const box = $('pmaFeedback');
                if (box) {
                    box.replaceChildren();
                    box.className = 'fb ok';
                    const st = document.createElement('strong');
                    st.style.color = 'var(--ok)';
                    st.textContent = '✅ Requête SELECT exécutée sur ' + wampState.activeDb;
                    box.appendChild(st);
                    renderExpectedResult(box, clean);
                    box.classList.remove('hidden');
                }
            } finally {
                Object.keys(DB_ROWS).forEach(k => delete DB_ROWS[k]);
                Object.assign(DB_ROWS, backup);
            }
            return;
        }

        showPmaFeedback('ko', 'Instruction non reconnue', 'Commandes supportées : `CREATE DATABASE`, `CREATE TABLE`, `ALTER TABLE ... ADD`, `DROP TABLE`, `INSERT INTO`, `UPDATE`, `DELETE FROM`, `SELECT`.');
    }

    function renderPmaPanel() {
        const panel = $('pmaPanel');
        if (!panel) return;
        panel.replaceChildren();
        document.querySelectorAll('.pma-tab').forEach(b => b.classList.toggle('active', b.dataset.pmatab === wampState.pmaTab));
        const dbObj = wampState.dbs[wampState.activeDb] || {};
        const tblNames = Object.keys(dbObj);
        const curTblObj = wampState.activeTbl ? dbObj[wampState.activeTbl] : null;

        if (wampState.pmaTab === 'overview') {
            if (tblNames.length) {
                const wrap = document.createElement('div'); wrap.className = 'tbl-wrap'; wrap.style.marginBottom = '15px';
                const tbl = document.createElement('table');
                const hr = tbl.createTHead().insertRow();
                ['Table', 'Lignes', 'Colonnes', 'Clé primaire', 'Actions'].forEach(h => { const th = document.createElement('th'); th.textContent = h; hr.appendChild(th); });
                const tb = tbl.createTBody();
                tblNames.forEach(tName => {
                    const tDef = dbObj[tName];
                    const tr = tb.insertRow();
                    const pks = tDef.cols.filter(c => c.pk).map(c => c.name).join(', ') || '—';
                    [tName, String(tDef.rows.length), String(tDef.cols.length), pks].forEach((val, idx) => {
                        const td = tr.insertCell(); td.textContent = val;
                        if (idx === 0) { td.style.color = 'var(--sky)'; td.style.fontWeight = '700'; }
                    });
                    const actTd = tr.insertCell();
                    const bBrowse = document.createElement('button'); bBrowse.type = 'button'; bBrowse.className = 'btn'; bBrowse.style.cssText = 'padding:3px 7px;font-size:.72rem;margin-right:4px;'; bBrowse.textContent = 'Parcourir';
                    bBrowse.onclick = () => { wampState.activeTbl = tName; wampState.pmaTab = 'browse'; saveWampState(); renderWampAll(); };
                    const bStruct = document.createElement('button'); bStruct.type = 'button'; bStruct.className = 'btn'; bStruct.style.cssText = 'padding:3px 7px;font-size:.72rem;margin-right:4px;'; bStruct.textContent = 'Structure';
                    bStruct.onclick = () => { wampState.activeTbl = tName; wampState.pmaTab = 'structure'; saveWampState(); renderWampAll(); };
                    const bDrop = document.createElement('button'); bDrop.type = 'button'; bDrop.className = 'btn'; bDrop.style.cssText = 'padding:3px 7px;font-size:.72rem;color:var(--ko);'; bDrop.textContent = 'Supprimer';
                    bDrop.onclick = () => executeWampSql(`DROP TABLE ${tName}`);
                    actTd.append(bBrowse, bStruct, bDrop);
                });
                wrap.appendChild(tbl);
                panel.appendChild(wrap);
            }

            const box = document.createElement('div');
            box.style.cssText = 'background:var(--elev);border:1px solid var(--bd);border-radius:10px;padding:12px;';
            const title = document.createElement('strong'); title.style.cssText = 'display:block;font-size:.88rem;margin-bottom:9px;color:var(--sky);';
            title.textContent = `➕ Constructeur temps réel — Nouvelle table dans « ${wampState.activeDb} »`;

            const previewBox = document.createElement('pre');
            previewBox.className = 'sol-pre mono';
            previewBox.style.marginBottom = '10px';
            const refreshLiveSqlPreview = () => renderHighlightedSQL(previewBox, buildCreateSqlFromBuilder(dbObj));

            const topRow = document.createElement('div'); topRow.className = 'row'; topRow.style.marginBottom = '10px';
            const nameIn = document.createElement('input'); nameIn.type = 'text'; nameIn.className = 'wamp-in'; nameIn.style.maxWidth = '240px';
            nameIn.placeholder = 'Nom de la table (ex: Projet_Tache)';
            nameIn.value = wampState.builderTableName;
            nameIn.oninput = () => { wampState.builderTableName = nameIn.value; refreshLiveSqlPreview(); };

            const addColBtn = document.createElement('button'); addColBtn.type = 'button'; addColBtn.className = 'btn'; addColBtn.textContent = '+ Ajouter une colonne';
            addColBtn.onclick = () => {
                wampState.builderCols.push({ name: '', type: 'VARCHAR', len: '100', pk: false, ai: false, fk: '' });
                renderPmaPanel();
            };
            topRow.append(nameIn, addColBtn);
            box.append(title, topRow);

            const fkTargets = getAllFkTargets(dbObj);
            wampState.builderCols.forEach((col, idx) => {
                const r = document.createElement('div'); r.className = 'col-builder-row';
                const cName = document.createElement('input'); cName.type = 'text'; cName.className = 'wamp-in'; cName.placeholder = 'Nom colonne'; cName.value = col.name;
                cName.oninput = () => { col.name = cName.value; refreshLiveSqlPreview(); };

                const cType = document.createElement('select'); cType.className = 'wamp-in';
                ['INT', 'VARCHAR', 'CHAR', 'FLOAT', 'DATE', 'DATETIME', 'BOOLEAN'].forEach(tp => {
                    const o = document.createElement('option'); o.value = tp; o.textContent = tp; if (col.type === tp) o.selected = true; cType.appendChild(o);
                });
                cType.onchange = () => { col.type = cType.value; refreshLiveSqlPreview(); };

                const cLen = document.createElement('input'); cLen.type = 'text'; cLen.className = 'wamp-in'; cLen.placeholder = 'Taille'; cLen.value = col.len;
                cLen.oninput = () => { col.len = cLen.value; refreshLiveSqlPreview(); };

                const pkLbl = document.createElement('label'); pkLbl.style.cssText = 'font-size:.73rem;display:flex;align-items:center;gap:3px;color:var(--warn);font-weight:700;';
                const pkChk = document.createElement('input'); pkChk.type = 'checkbox'; pkChk.checked = col.pk;
                pkChk.onchange = () => { col.pk = pkChk.checked; refreshLiveSqlPreview(); };
                pkLbl.append(pkChk, document.createTextNode('PK'));

                const aiLbl = document.createElement('label'); aiLbl.style.cssText = 'font-size:.73rem;display:flex;align-items:center;gap:3px;color:var(--tx2);';
                const aiChk = document.createElement('input'); aiChk.type = 'checkbox'; aiChk.checked = col.ai;
                aiChk.onchange = () => { col.ai = aiChk.checked; refreshLiveSqlPreview(); };
                aiLbl.append(aiChk, document.createTextNode('A_I'));

                const fkSel = document.createElement('select'); fkSel.className = 'wamp-in'; fkSel.title = 'Clé étrangère (REFERENCES)';
                fkTargets.forEach(tgt => {
                    const o = document.createElement('option'); o.value = tgt; o.textContent = tgt ? `FK → ${tgt}` : 'Aucune FK'; if (col.fk === tgt) o.selected = true; fkSel.appendChild(o);
                });
                fkSel.onchange = () => { col.fk = fkSel.value; refreshLiveSqlPreview(); };

                const delB = document.createElement('button'); delB.type = 'button'; delB.className = 'btn'; delB.style.cssText = 'padding:4px 7px;color:var(--ko);'; delB.textContent = '✕';
                delB.onclick = () => { if (wampState.builderCols.length > 1) { wampState.builderCols.splice(idx, 1); renderPmaPanel(); } };

                r.append(cName, cType, cLen, pkLbl, aiLbl, fkSel, delB);
                box.appendChild(r);
            });

            refreshLiveSqlPreview();
            const execCreateBtn = document.createElement('button'); execCreateBtn.type = 'button'; execCreateBtn.className = 'btn btn-ok'; execCreateBtn.style.marginTop = '8px';
            execCreateBtn.textContent = '⚡ Exécuter ce CREATE TABLE en temps réel';
            execCreateBtn.onclick = () => {
                const tName = sanitizeIdent(nameIn.value);
                if (!tName) return showPmaFeedback('ko', 'Nom requis', 'Saisis un nom valide pour la nouvelle table.');
                const validCols = wampState.builderCols.filter(c => sanitizeIdent(c.name));
                if (!validCols.length) return showPmaFeedback('ko', 'Colonnes manquantes', 'Renseigne au moins un nom de colonne.');
                executeWampSql(buildCreateSqlFromBuilder(dbObj));
            };
            box.append(previewBox, execCreateBtn);
            panel.appendChild(box);
            return;
        }

        if (wampState.pmaTab === 'sql') {
            const info = document.createElement('p'); info.style.cssText = 'font-size:.82rem;color:var(--tx2);margin-bottom:8px;';
            renderRichText(info, `Exécute directement des commandes SQL sur \`${wampState.activeDb}\` (\`CREATE TABLE\`, \`ALTER TABLE\`, \`INSERT INTO\`, \`SELECT\`, \`UPDATE\`, \`DELETE\`) :`);
            const ed = document.createElement('textarea'); ed.maxLength = 1000; ed.spellcheck = false;
            ed.placeholder = curTblObj ? `SELECT * FROM ${wampState.activeTbl};` : 'CREATE TABLE Utilisateur (Id INT PRIMARY KEY, Nom VARCHAR(100));';
            const runBtn = document.createElement('button'); runBtn.type = 'button'; runBtn.className = 'btn btn-ok'; runBtn.style.marginTop = '9px'; runBtn.textContent = '▶ Exécuter sur WampServer';
            runBtn.onclick = () => executeWampSql(ed.value);
            panel.append(info, ed, runBtn);
            return;
        }

        if (!curTblObj) {
            const empty = document.createElement('p'); empty.style.cssText = 'font-size:.84rem;color:var(--tx2);';
            empty.textContent = 'Aucune table sélectionnée. Crée d\'abord une table dans l\'onglet « Tables & Nouvelle table ».';
            panel.appendChild(empty);
            return;
        }

        if (wampState.pmaTab === 'structure') {
            const wrap = document.createElement('div'); wrap.className = 'tbl-wrap';
            const tbl = document.createElement('table');
            const hr = tbl.createTHead().insertRow();
            ['#', 'Nom', 'Type', 'Clé / Index', 'Extra'].forEach(h => { const th = document.createElement('th'); th.textContent = h; hr.appendChild(th); });
            const tb = tbl.createTBody();
            curTblObj.cols.forEach((c, i) => {
                const tr = tb.insertRow();
                const keyTxt = [c.pk ? '🔑 PRIMARY' : '', c.fk ? `🔗 FK → ${c.fk}` : ''].filter(Boolean).join(' · ') || '—';
                [String(i + 1), c.name, c.len ? `${c.type}(${c.len})` : c.type, keyTxt, c.ai ? 'AUTO_INCREMENT' : '—'].forEach((v, ci) => {
                    const td = tr.insertCell(); td.textContent = v;
                    if (ci === 3 && c.pk) td.style.color = 'var(--warn)';
                    else if (ci === 3 && c.fk) td.style.color = 'var(--ind)';
                });
            });
            wrap.appendChild(tbl);
            panel.appendChild(wrap);
        } else if (wampState.pmaTab === 'browse') {
            const wrap = document.createElement('div'); wrap.className = 'tbl-wrap';
            const tbl = document.createElement('table');
            const hr = tbl.createTHead().insertRow();
            curTblObj.cols.forEach(c => { const th = document.createElement('th'); th.textContent = c.name; hr.appendChild(th); });
            const tb = tbl.createTBody();
            if (!curTblObj.rows.length) {
                const td = tb.insertRow().insertCell(); td.colSpan = Math.max(1, curTblObj.cols.length); td.style.color = 'var(--tx2)'; td.textContent = 'Table vide (0 ligne). Utilise l\'onglet « Insérer » pour ajouter des données.';
            } else {
                curTblObj.rows.forEach(r => {
                    const tr = tb.insertRow();
                    curTblObj.cols.forEach(c => {
                        const td = tr.insertCell();
                        const v = r[c.name];
                        td.textContent = v == null ? 'NULL' : String(v);
                        if (typeof v === 'number') td.style.color = 'var(--warn)';
                    });
                });
            }
            wrap.appendChild(tbl);
            panel.appendChild(wrap);
        } else if (wampState.pmaTab === 'insert') {
            const wrap = document.createElement('div'); wrap.className = 'tbl-wrap'; wrap.style.marginBottom = '10px';
            const tbl = document.createElement('table');
            const hr = tbl.createTHead().insertRow();
            ['Colonne', 'Type', 'Valeur'].forEach(h => { const th = document.createElement('th'); th.textContent = h; hr.appendChild(th); });
            const tb = tbl.createTBody();
            const inputs = {};
            curTblObj.cols.forEach(c => {
                const tr = tb.insertRow();
                const td1 = tr.insertCell(); td1.textContent = c.name;
                const td2 = tr.insertCell(); td2.textContent = c.len ? `${c.type}(${c.len})` : c.type;
                const td3 = tr.insertCell();
                const inp = document.createElement('input'); inp.type = 'text'; inp.className = 'wamp-in';
                inp.placeholder = c.ai ? '(Auto-incrément)' : (c.fk ? `Ex: ${c.fk}` : (c.type === 'DATE' ? '2026-12-10' : ''));
                inputs[c.name] = { inp, col: c };
                td3.appendChild(inp);
            });
            wrap.appendChild(tbl);
            const insBtn = document.createElement('button'); insBtn.type = 'button'; insBtn.className = 'btn btn-ok'; insBtn.textContent = '➕ Exécuter INSERT INTO';
            insBtn.onclick = () => {
                const cNames = [], cVals = [];
                for (const [name, { inp, col }] of Object.entries(inputs)) {
                    const rawV = inp.value.trim();
                    if (!rawV && col.ai) continue;
                    cNames.push(name);
                    if (!rawV) cVals.push('NULL');
                    else if (['INT', 'FLOAT'].includes(col.type) && /^-?\d+(?:\.\d+)?$/.test(rawV)) cVals.push(rawV);
                    else cVals.push(`'${rawV.replace(/'/g, "''")}'`);
                }
                executeWampSql(`INSERT INTO ${wampState.activeTbl} (${cNames.join(', ')}) VALUES (${cVals.join(', ')});`);
                wampState.pmaTab = 'browse';
                renderWampAll();
            };
            panel.append(wrap, insBtn);
        }
    }

    function exportWampSqlDump() {
        const dbObj = wampState.dbs[wampState.activeDb] || {};
        const lines = [`-- Dump SQL généré par WampServer Virtuel`, `-- Base de données : \`${wampState.activeDb}\``, `CREATE DATABASE IF NOT EXISTS \`${wampState.activeDb}\`;`, `USE \`${wampState.activeDb}\`;`, ''];
        for (const [tName, tDef] of Object.entries(dbObj)) {
            const colLines = tDef.cols.map(c => `  \`${c.name}\` ${c.len ? `${c.type}(${c.len})` : c.type}${c.ai ? ' AUTO_INCREMENT' : ''}`);
            const pks = tDef.cols.filter(c => c.pk).map(c => `\`${c.name}\``);
            if (pks.length) colLines.push(`  PRIMARY KEY (${pks.join(', ')})`);
            tDef.cols.filter(c => c.fk && c.fk.includes('.')).forEach(c => {
                const [rt, rc] = c.fk.split('.');
                colLines.push(`  FOREIGN KEY (\`${c.name}\`) REFERENCES \`${rt}\`(\`${rc}\`)`);
            });
            lines.push(`CREATE TABLE \`${tName}\` (\n${colLines.join(',\n')}\n);`);
            tDef.rows.forEach(r => {
                const cols = tDef.cols.map(c => `\`${c.name}\``).join(', ');
                const vals = tDef.cols.map(c => r[c.name] == null ? 'NULL' : (typeof r[c.name] === 'number' ? String(r[c.name]) : `'${String(r[c.name]).replace(/'/g, "''")}'`)).join(', ');
                lines.push(`INSERT INTO \`${tName}\` (${cols}) VALUES (${vals});`);
            });
            lines.push('');
        }
        const blob = new Blob([lines.join('\n')], { type: 'application/sql;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${wampState.activeDb}.sql`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showPmaFeedback('ok', '💾 Export .SQL téléchargé', `Fichier \`${wampState.activeDb}.sql\` généré avec structure et données.`);
    }

    function renderWampAll() {
        renderWampTree();
        renderPmaPanel();
    }

    /* =====================================================================
       9. NAVIGATION, INITIALISATION & ÉCOUTEURS
       ===================================================================== */
    function switchTab(mode) {
        const views = { sql: 'sqlView', ddl: 'ddlView', model: 'modelView', wamp: 'wampView', code: 'codeView', course: 'courseView' };
        const filters = { sql: 'sqlFiltersBox', ddl: 'ddlFiltersBox', model: 'modelFiltersBox', wamp: 'wampFiltersBox', code: 'codeFiltersBox', course: 'courseFiltersBox' };
        const tabs = { sql: ['tabSqlBtn', 'miniSqlBtn'], ddl: ['tabDdlBtn', 'miniDdlBtn'], model: ['tabModelBtn', 'miniModelBtn'], wamp: ['tabWampBtn', 'miniWampBtn'], code: ['miniCodeBtn'], course: ['tabCourseBtn', 'miniCourseBtn'] };
        const sectionTitles = {
            sql: 'Parcours & Filtres · SQL',
            ddl: 'Parcours & Filtres · DDL / DML',
            model: 'Parcours & Filtres · MCD → MLD',
            wamp: 'Parcours & Filtres · WampServer',
            course: 'Parcours & Filtres · Cours',
            code: `Atelier Code · ${CODE_DOMAINS[activeCodeDomain]?.label || 'Programmation'}`
        };
        if ($('sidebarSectionTitle')) $('sidebarSectionTitle').textContent = sectionTitles[mode] || 'Parcours & Filtres';
        for (const k of Object.keys(views)) {
            const active = k === mode;
            if ($(views[k])) $(views[k]).classList.toggle('hidden', !active);
            if ($(filters[k])) $(filters[k]).classList.toggle('hidden', !active);
            tabs[k].forEach(id => { if ($(id)) $(id).classList.toggle('active', active); });
        }
        if (mode !== 'code') {
            document.querySelectorAll('#allDomainsNav .domain-btn[data-cdom]').forEach(b => b.classList.remove('active'));
        }
        if (mode === 'wamp') renderWampAll();
        startExamTimer();
    }

    function attachKwBar(barId, editorId, kws) {
        const bar = $(barId);
        if (!bar) return;
        kws.forEach(k => {
            const b = document.createElement('button');
            b.type = 'button'; b.className = 'kw'; b.textContent = k;
            b.onclick = () => {
                const ed = $(editorId);
                if (!ed) return;
                const s = ed.selectionStart, e = ed.selectionEnd, v = ed.value;
                const ins = `${s > 0 && !/[\s(]/.test(v[s - 1]) ? ' ' : ''}${k}${e === v.length || !/[\s);,]/.test(v[e]) ? ' ' : ''}`;
                ed.value = v.slice(0, s) + ins + v.slice(e);
                ed.setSelectionRange(s + ins.length, s + ins.length);
                ed.focus();
            };
            bar.appendChild(b);
        });
    }

    attachKwBar('kwBar', 'editor', ['SELECT', 'DISTINCT', '*', 'FROM', 'WHERE', 'AND', 'OR', 'BETWEEN', 'IN', 'LIKE', 'IS NOT NULL', 'ORDER BY', 'ASC', 'DESC', 'LIMIT', 'COUNT', 'AVG', 'SUM', 'GROUP BY', 'HAVING', 'JOIN', 'ON', 'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM']);
    attachKwBar('ddlKwBar', 'ddlEditor', ['CREATE TABLE', 'ALTER TABLE', 'ADD', 'MODIFY', 'CHANGE', 'DROP', 'PRIMARY KEY', 'FOREIGN KEY', 'REFERENCES', 'INT', 'VARCHAR(100)', 'CHAR(2)', 'DATE', 'FLOAT', 'NOT NULL', 'DEFAULT', 'UPDATE', 'SET', 'WHERE']);

    if ($('scenarioSel')) {
        SCENARIOS.forEach((s, i) => {
            const opt = document.createElement('option');
            opt.value = String(i);
            opt.textContent = `${i + 1}. ${s.title}`;
            $('scenarioSel').appendChild(opt);
        });
    }

    if ($('datasetPackSel')) {
        Object.entries(DATASET_PACKS).forEach(([k, pack]) => {
            const opt = document.createElement('option');
            opt.value = k;
            opt.textContent = pack.label;
            $('datasetPackSel').appendChild(opt);
        });
        on('datasetPackSel', 'change', (e) => applyDatasetPack(e.target.value, { syncWamp: true, reloadExercise: true }));
    }

    on('tabSqlBtn', 'click', () => switchTab('sql'));
    on('miniSqlBtn', 'click', () => switchTab('sql'));
    on('tabDdlBtn', 'click', () => switchTab('ddl'));
    on('miniDdlBtn', 'click', () => switchTab('ddl'));
    on('tabModelBtn', 'click', () => switchTab('model'));
    on('miniModelBtn', 'click', () => switchTab('model'));
    on('tabWampBtn', 'click', () => switchTab('wamp'));
    on('miniWampBtn', 'click', () => switchTab('wamp'));
    on('miniCodeBtn', 'click', () => openCodeDomain(activeCodeDomain));
    on('tabCourseBtn', 'click', () => {
        switchTab('course');
        renderCourses(currentCourseLevel, currentCourseDomain);
    });
    on('miniCourseBtn', 'click', () => {
        switchTab('course');
        renderCourses(currentCourseLevel, currentCourseDomain);
    });
    on('sbToggleBtn', 'click', () => { uiPrefs.sidebarCollapsed = !uiPrefs.sidebarCollapsed; applyUiPrefs(); });

    document.querySelectorAll('#allDomainsNav .domain-btn[data-cdom]').forEach(btn => {
        btn.onclick = () => openCodeDomain(btn.dataset.cdom);
    });
    on('codeDomQuickSel', 'change', (e) => openCodeDomain(e.target.value));
    on('codeDiffSel', 'change', regenerateCodeExercise);
    on('regenCodeBtn', 'click', regenerateCodeExercise);
    on('valCodeBtn', 'click', validateCodeExercise);
    on('solCodeBtn', 'click', () => showCodeFeedback('info', '📘 Solution de référence', curCodeEx.hint, curCodeEx.solution));
    on('codeHintBtn', 'click', () => { renderRichText($('codeHintBox'), `Indice : ${curCodeEx.hint}`); $('codeHintBox')?.classList.toggle('hidden'); });
    on('clearCodeBtn', 'click', () => { if ($('codeEditor')) { $('codeEditor').value = ''; $('codeEditor').focus(); } });
    on('codeEditor', 'keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); validateCodeExercise(); } });
    on('openDomainCourseBtn', 'click', () => { switchTab('course'); renderCourses(currentCourseLevel, activeCodeDomain); });

    // Écouteurs WampServer / phpMyAdmin
    on('createDbBtn', 'click', () => {
        const name = sanitizeIdent($('newDbInput')?.value);
        if (!name) return showPmaFeedback('ko', 'Nom requis', 'Saisis un nom valide pour créer une base de données.');
        if ($('newDbInput')) $('newDbInput').value = '';
        executeWampSql(`CREATE DATABASE ${name}`);
    });
    on('dropDbBtn', 'click', () => {
        const old = wampState.activeDb;
        if (old === 'cours_sql') return;
        delete wampState.dbs[old];
        wampState.activeDb = 'cours_sql';
        wampState.activeTbl = Object.keys(wampState.dbs.cours_sql || {})[0] || 'Employer';
        saveWampState();
        syncCurrentWampToEngine();
        renderWampAll();
        showPmaFeedback('info', '🗑️ Base supprimée', `La base virtuelle \`${old}\` a été supprimée.`);
    });
    document.querySelectorAll('.pma-tab').forEach(b => {
        b.onclick = () => { wampState.pmaTab = b.dataset.pmatab; $('pmaFeedback')?.classList.add('hidden'); renderPmaPanel(); };
    });
    on('wampRestartBtn', 'click', () => {
        ['wampMainLed', 'sbWampLed'].forEach(id => { if ($(id)) $(id).className = 'wamp-led warn'; });
        setTimeout(() => {
            ['wampMainLed', 'sbWampLed'].forEach(id => { if ($(id)) $(id).className = 'wamp-led'; });
            showPmaFeedback('ok', '🟢 Services WampServer redémarrés', 'Apache 2.4, MariaDB 10.11 et PHP 8.3 sont opérationnels.');
        }, 300);
    });
    on('wampSyncSqlBtn', 'click', () => {
        syncCurrentWampToEngine({ openSqlTab: true, announce: true });
    });
    on('restoreDbBtn', 'click', () => {
        applyDatasetPack('cours', { syncWamp: false, reloadExercise: false });
        $('restoreDbBtn')?.classList.add('hidden');
        showFeedback('info', '↩️ Base du cours rétablie', 'Les tables `Employer`, `Achat`, `Agence` et `Utilisateur` ont été rechargées.');
    });
    on('wampDumpBtn', 'click', exportWampSqlDump);
    on('sbExportSqlBtn', 'click', exportWampSqlDump);

    // Écouteurs Atelier DDL/ALTER/UPDATE
    on('ddlCatSel', 'change', () => loadDdlExercise(false));
    on('regenDdlBtn', 'click', () => loadDdlExercise(true));
    on('valDdlBtn', 'click', validateDdlExercise);
    on('solDdlBtn', 'click', () => {
        const ex = DDL_EXERCISES[ddlIdx], box = $('ddlFbBox');
        if (!box) return;
        box.replaceChildren(); box.className = 'fb info';
        const s = document.createElement('strong'); s.style.color = 'var(--sky)'; s.textContent = '📘 Solution de référence';
        const p = document.createElement('p'); p.style.marginTop = '5px'; renderRichText(p, ex.hint);
        const pre = document.createElement('pre'); pre.className = 'sol-pre mono'; renderHighlightedSQL(pre, ex.solution);
        box.append(s, p, pre); box.classList.remove('hidden');
    });
    on('ddlHintBtn', 'click', () => { renderRichText($('ddlHintBox'), `Indice : ${DDL_EXERCISES[ddlIdx].hint}`); $('ddlHintBox')?.classList.toggle('hidden'); });
    on('clearDdlBtn', 'click', () => { if ($('ddlEditor')) { $('ddlEditor').value = ''; $('ddlEditor').focus(); } });
    on('ddlEditor', 'keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); validateDdlExercise(); } });

    // Écouteurs Cours & Scénarios
    on('courseLvlSel', 'change', (e) => {
        switchTab('course');
        renderCourses(e.target.value, currentCourseDomain);
    });
    on('courseDomainSel', 'change', (e) => renderCourses(currentCourseLevel, e.target.value));
    on('courseTopDomSel', 'change', (e) => renderCourses(currentCourseLevel, e.target.value));
    document.querySelectorAll('.lvl-btn').forEach(b => { b.onclick = () => renderCourses(b.dataset.clvl, currentCourseDomain); });
    on('scenarioSel', 'change', (e) => loadScenario(Number(e.target.value) || 0));
    on('nextScenarioBtn', 'click', () => loadScenario(mState.idx + 1));

    // Paramètres & Modale API
    on('settingsBtn', 'click', () => $('settingsModal')?.classList.remove('hidden'));
    on('closeSettingsBtn', 'click', () => $('settingsModal')?.classList.add('hidden'));
    on('doneSettingsBtn', 'click', () => $('settingsModal')?.classList.add('hidden'));
    on('settingsModal', 'click', e => { if (e.target.id === 'settingsModal') $('settingsModal')?.classList.add('hidden'); });
    on('themeSel', 'change', (e) => applyTheme(e.target.value));
    on('scaleRange', 'input', (e) => { uiPrefs.scale = Number(e.target.value); applyUiPrefs(); });
    on('fontRange', 'input', (e) => { uiPrefs.font = Number(e.target.value); applyUiPrefs(); });
    on('examChk', 'change', (e) => { uiPrefs.examMode = e.target.checked; applyUiPrefs(); startExamTimer(); });
    on('resetUiBtn', 'click', () => {
        applyTheme('nuit-ardoise');
        uiPrefs.scale = 100;
        uiPrefs.font = 15;
        uiPrefs.boldText = false;
        uiPrefs.fontColor = '';
        uiPrefs.examMode = false;
        applyUiPrefs();
        startExamTimer();
    });

    on('resetBtn', 'click', () => { stats = { ok: 0, tot: 0, streak: 0, xp: 0, mcdDone: 0, ddlDone: 0 }; saveStats(); });
    on('regenBtn', 'click', regenerate);
    on('diffSel', 'change', regenerate);
    on('conceptSel', 'change', regenerate);
    on('valBtn', 'click', validate);
    on('solBtn', 'click', () => showFeedback('info', '📘 Solution attendue', cur.hint, cur.solution));
    on('hintBtn', 'click', () => { renderRichText($('hintBox'), `Indice : ${cur.hint}`); $('hintBox')?.classList.toggle('hidden'); });
    on('clearBtn', 'click', () => { if ($('editor')) { $('editor').value = ''; $('editor').focus(); } });
    on('schemaBtn', 'click', () => { if ($('schemaBtn') && $('schemaBody')) $('schemaBtn').textContent = $('schemaBody').classList.toggle('hidden') ? 'Afficher' : 'Replier'; });
    on('closeAlertBtn', 'click', () => $('alertBar')?.classList.add('hidden'));
    on('editor', 'keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); validate(); } });

    on('apiBtn', 'click', () => { $('apiModal')?.classList.remove('hidden'); checkAIHealth(); });
    on('closeModalBtn', 'click', () => $('apiModal')?.classList.add('hidden'));
    on('cancelKeyBtn', 'click', () => $('apiModal')?.classList.add('hidden'));
    on('apiModal', 'click', e => { if (e.target.id === 'apiModal') $('apiModal')?.classList.add('hidden'); });
    on('checkAIButton', 'click', checkAIHealth);
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            $('settingsModal')?.classList.add('hidden');
            $('apiModal')?.classList.add('hidden');
        }
    });

    buildSchemaUI();
    loadState();
    initTypographySettingsControls();
    loadWampState();
    loadDdlExercise(false);
    loadScenario(0);
    renderCourses('Débutant', 'ALL');
    regenerate();
    checkAIHealth();
})();
