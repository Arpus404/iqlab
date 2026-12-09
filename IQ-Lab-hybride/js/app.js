(() => {
        'use strict';
        const $ = (id) => document.getElementById(id);

        /* =====================================================================
           1. DONNÉES DE RÉFÉRENCE, CONSTANTES & ÉTAT GLOBAL
           ===================================================================== */
        const AI_API_BASE = 'https://iqlab.arpus.workers.dev';
        try { sessionStorage.removeItem('sql_rev_gemini_key'); } catch (_) {}
        let aiHealth = { checked: false, gemini: false, cloudflare: false };
        const ST_STATS = 'sql_rev_stats_v2';
        const ST_UI = 'sql_rev_ui_v2';
        const VALID_THEMES = ['nuit-ardoise', 'clair-papier', 'foret-emeraude', 'dracula-violet', 'nord-polaire', 'terminal-matrix', 'ambre-solaire', 'ocean-abysses', 'cerise-nocturne', 'sepia-doux'];

        const SCHEMA_META = [
            { name: 'capteurs', cls: 'c-cap', pk: 'PK: num_Capteur', fk: '', sig: 'num_Capteur (INT), nom_Capteur (VARCHAR), emplacement (VARCHAR)' },
            { name: 'mesure', cls: 'c-mes', pk: 'PK: id_mesure', fk: 'FK: num_Capteur, num_Mesure', sig: 'id_mesure (INT), num_Capteur (INT), num_Mesure (INT), date_Mesure (DATETIME), val_Mesure (FLOAT)' },
            { name: 'mesurandes', cls: 'c-mnd', pk: 'PK: num_Mesure', fk: '', sig: 'num_Mesure (INT), lib_Mesure (VARCHAR), unite_Mesurandes (VARCHAR)' }
        ];

        const DB_ROWS = {
            capteurs: [
                { num_Capteur: 1, nom_Capteur: 'BMP280', emplacement: 'Salon' },
                { num_Capteur: 2, nom_Capteur: 'DHT22', emplacement: 'Cuisine' },
                { num_Capteur: 3, nom_Capteur: 'DS18B20', emplacement: 'Bureau' },
                { num_Capteur: 4, nom_Capteur: 'BME680', emplacement: 'Garage' }
            ],
            mesure: [
                { id_mesure: 14, num_Capteur: 1, num_Mesure: 1, date_Mesure: '2026-12-09 14:00', val_Mesure: 21.5 },
                { id_mesure: 27, num_Capteur: 1, num_Mesure: 2, date_Mesure: '2026-12-09 14:05', val_Mesure: 1013.0 },
                { id_mesure: 42, num_Capteur: 2, num_Mesure: 1, date_Mesure: '2026-12-09 14:10', val_Mesure: 18.0 },
                { id_mesure: 68, num_Capteur: 3, num_Mesure: 1, date_Mesure: '2026-12-09 14:15', val_Mesure: 25.4 }
            ],
            mesurandes: [
                { num_Mesure: 1, lib_Mesure: 'Temperature', unite_Mesurandes: '°C' },
                { num_Mesure: 2, lib_Mesure: 'Pression', unite_Mesurandes: 'hPa' },
                { num_Mesure: 3, lib_Mesure: 'Humidite', unite_Mesurandes: '%' }
            ]
        };

        let stats = { ok: 0, tot: 0, streak: 0, xp: 0, mcdDone: 0, ddlDone: 0 };
        let uiPrefs = { theme: 'nuit-ardoise', scale: 100, font: 15, examMode: false, sidebarCollapsed: false };
        let cur = null;
        let lastSig = '';
        let solved = false;
        let examTimer = null;
        let examLeft = 90;

        function updateHeader() {
            const lvl = Math.floor((stats.xp || 0) / 100) + 1;
            $('lvlDisp').textContent = String(lvl);
            $('xpDisp').textContent = `${stats.xp || 0} XP`;
            $('scoreDisp').textContent = `${stats.ok || 0} / ${stats.tot || 0}`;
            $('streakDisp').textContent = `${stats.streak || 0} 🔥`;

            const hasAI = aiHealth.gemini || aiHealth.cloudflare;
            const pill = $('modePill');
            pill.textContent = hasAI ? 'IA hybride disponible' : 'Mode local (secours)';
            pill.className = hasAI ? 'pill ai hide-md' : 'pill hide-md';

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
                $('badgeCount').textContent = `${unlockedCount} / ${badges.length}`;
            }
        }

        function renderRichText(target, text) {
            target.replaceChildren();
            for (const part of String(text || '').split(/(`[^`]+`)/g)) {
                if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
                    const code = document.createElement('code');
                    code.className = 'code-pill';
                    code.textContent = part.slice(1, -1);
                    target.appendChild(code);
                } else if (part) target.appendChild(document.createTextNode(part));
            }
        }

        function renderHighlightedSQL(target, sql) {
            target.replaceChildren();
            const rx = /(\b(?:SELECT|DISTINCT|FROM|WHERE|AND|OR|BETWEEN|IN|LIKE|ORDER BY|GROUP BY|HAVING|INNER JOIN|JOIN|ON|ASC|DESC|LIMIT|COUNT|MIN|MAX|AVG|SUM|INSERT INTO|VALUES|UPDATE|SET|DELETE FROM|DELETE|CREATE TABLE|ALTER TABLE|ADD COLUMN|ADD|MODIFY COLUMN|MODIFY|DROP COLUMN|DROP|PRIMARY KEY|FOREIGN KEY|REFERENCES|NOT NULL|UNIQUE|DEFAULT|AUTO_INCREMENT|INT|VARCHAR|DATE|DATETIME|FLOAT|DECIMAL|BOOLEAN|class|public|private|protected|virtual|override|void|bool|std|string|cout|endl|def|return|import|from|if|elif|else|for|while|try|except|with|as|async|await|fetch|function|const|let|document|querySelector|addEventListener|echo|foreach|PDO|prepare|execute|render_template|jsonify|request|route|extends|block|endblock)\b|'[^']*'|"[^"]*"|\b\d+(?:\.\d+)?\b)/gi;
            let last = 0, m;
            while ((m = rx.exec(sql)) !== null) {
                if (m.index > last) target.appendChild(document.createTextNode(sql.slice(last, m.index)));
                const span = document.createElement('span');
                const tok = m[0];
                span.className = (tok.startsWith("'") || tok.startsWith('"')) ? 'tok-str' : (/^\d/.test(tok) ? 'tok-num' : 'tok-kw');
                span.textContent = tok;
                target.appendChild(span);
                last = rx.lastIndex;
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
                        title: '1. Lire et filtrer les données (SELECT & WHERE)',
                        desc: 'La clause `SELECT` choisit les colonnes à afficher, `FROM` désigne la table, et `WHERE` filtre les lignes selon une condition.',
                        points: ['Utilise `*` uniquement pour tout afficher.', 'Les chaînes de caractères s\'entourent toujours de guillemets simples `\'...\'`.', 'Les nombres (`INT`, `FLOAT`) s\'écrivent sans guillemets.'],
                        sql: "SELECT nom_Capteur, emplacement\nFROM capteurs\nWHERE emplacement = 'Salon';",
                        targetTab: 'sql'
                    },
                    {
                        title: '2. Trier et limiter les résultats (ORDER BY & LIMIT)',
                        desc: '`ORDER BY` trie les lignes par ordre croissant (`ASC`, par défaut) ou décroissant (`DESC`). `LIMIT` restreint le nombre de lignes renvoyées.',
                        points: ['`ORDER BY` se place toujours après `WHERE`.', '`LIMIT 1` combiné à `ORDER BY val_Mesure DESC` permet d\'obtenir le record maximal.'],
                        sql: "SELECT id_mesure, val_Mesure\nFROM mesure\nORDER BY val_Mesure DESC\nLIMIT 3;",
                        targetTab: 'sql'
                    },
                    {
                        title: '3. Insérer et modifier des lignes (INSERT & UPDATE)',
                        desc: '`INSERT INTO` ajoute un nouvel enregistrement. `UPDATE ... SET ... WHERE` modifie des lignes existantes.',
                        points: ['⚠️ Ne jamais oublier la clause `WHERE` dans un `UPDATE`, sous peine de modifier toute la table !'],
                        sql: "UPDATE capteurs\nSET emplacement = 'Atelier'\nWHERE emplacement = 'Garage';",
                        targetTab: 'ddl'
                    }
                ],
                'Intermédiaire': [
                    {
                        title: '1. Jointures entre tables (INNER JOIN ... ON)',
                        desc: 'Une base relationnelle sépare les données en plusieurs tables reliées par des clés primaires (`PK`) et étrangères (`FK`). `INNER JOIN` les réassemble.',
                        points: ['La clause `ON` indique l\'égalité entre la clé étrangère et la clé primaire : `mesure.num_Capteur = capteurs.num_Capteur`.'],
                        sql: "SELECT nom_Capteur, val_Mesure, date_Mesure\nFROM mesure\nINNER JOIN capteurs ON mesure.num_Capteur = capteurs.num_Capteur\nWHERE emplacement = 'Salon';",
                        targetTab: 'sql'
                    },
                    {
                        title: '2. Agrégations et regroupements (COUNT, AVG, GROUP BY)',
                        desc: 'Les fonctions `COUNT()`, `AVG()`, `MIN()`, `MAX()` calculent une synthèse. `GROUP BY` découpe le calcul par catégorie.',
                        points: ['Toute colonne présente dans `SELECT` hors fonction d\'agrégation doit figurer dans `GROUP BY`.'],
                        sql: "SELECT num_Capteur, COUNT(*), AVG(val_Mesure)\nFROM mesure\nGROUP BY num_Capteur;",
                        targetTab: 'sql'
                    },
                    {
                        title: '3. Créer une table avec clés (CREATE TABLE, PK, FK)',
                        desc: 'Le langage DDL (`Data Definition Language`) définit la structure des tables et garantit l\'intégrité référentielle.',
                        points: ['`PRIMARY KEY` identifie chaque ligne de manière unique.', '`FOREIGN KEY (col) REFERENCES table_parent(pk)` empêche d\'insérer un identifiant inexistant.'],
                        sql: "CREATE TABLE alerte_capteur (\n  id_alerte INT PRIMARY KEY,\n  num_Capteur INT,\n  seuil_max FLOAT NOT NULL,\n  FOREIGN KEY (num_Capteur) REFERENCES capteurs(num_Capteur)\n);",
                        targetTab: 'ddl'
                    }
                ],
                'Expert': [
                    {
                        title: '1. Faire évoluer un schéma en production (ALTER TABLE)',
                        desc: '`ALTER TABLE` permet d\'ajouter (`ADD COLUMN`), modifier (`MODIFY COLUMN`) ou contraindre (`ADD FOREIGN KEY`) une table existante sans perdre ses données.',
                        points: ['Ajouter `NOT NULL` sur une table déjà peuplée nécessite une valeur par défaut ou une table vide.', 'On peut ajouter une clé étrangère a posteriori avec `ALTER TABLE ... ADD FOREIGN KEY`.'],
                        sql: "ALTER TABLE capteurs\nADD COLUMN date_install DATE;",
                        targetTab: 'ddl'
                    },
                    {
                        title: '2. Passage MCD → MLD et Clés Primaires Composées',
                        desc: 'Lorsqu\'une association relie deux entités avec des cardinalités `(0,N) — (0,N)` (ex. `ADHERENT` et `LIVRE`), elle devient une table associative dans le MLD.',
                        points: ['Sa clé primaire est la combinaison des deux clés étrangères : `PRIMARY KEY (id_adherent, isbn)`.', 'Un attribut porté par l\'association (ex. `date_emprunt`) devient une colonne de cette table.'],
                        sql: "CREATE TABLE EMPRUNTER (\n  id_adherent INT,\n  isbn VARCHAR(20),\n  date_emprunt DATE NOT NULL,\n  PRIMARY KEY (id_adherent, isbn),\n  FOREIGN KEY (id_adherent) REFERENCES ADHERENT(id_adherent),\n  FOREIGN KEY (isbn) REFERENCES LIVRE(isbn)\n);",
                        targetTab: 'ddl'
                    },
                    {
                        title: '3. Ordre logique d\'exécution d\'une requête SQL',
                        desc: 'Comprendre l\'ordre réel d\'évaluation par le moteur SQL évite les erreurs d\'alias ou de filtrage sur agrégats :',
                        points: ['1. `FROM` et `JOIN ... ON` (assemblage des tables)', '2. `WHERE` (filtrage des lignes brutes avant regroupement)', '3. `GROUP BY` puis `HAVING` (filtrage sur les groupes)', '4. `SELECT` → `DISTINCT` → `ORDER BY` → `LIMIT`.'],
                        sql: "SELECT lib_Mesure, AVG(val_Mesure)\nFROM mesure\nINNER JOIN mesurandes ON mesure.num_Mesure = mesurandes.num_Mesure\nGROUP BY lib_Mesure\nORDER BY AVG(val_Mesure) DESC;",
                        targetTab: 'sql'
                    }
                ]
            },
            'CPP': {
                'Débutant': [
                    {
                        title: '1. Déclarer une classe et l\'encapsulation (private / public)',
                        desc: 'En C++, une `class` regroupe des attributs (`private` par défaut) et des méthodes (`public`). Ne pas oublier le `;` final.',
                        points: ['Protège les attributs en `private` et expose des getters/setters en `public`.', 'Utilise `const` sur les getters qui ne modifient pas l\'objet.'],
                        sql: "class Capteur {\nprivate:\n    int id;\n    float valeur;\npublic:\n    float getValeur() const { return valeur; }\n};",
                        targetTab: 'code:CPP'
                    },
                    {
                        title: '2. Constructeur et liste d\'initialisation',
                        desc: 'Le constructeur porte le même nom que la classe et initialise les attributs dès la création de l\'objet.',
                        points: ['Préfère la liste d\'initialisation `: id(i), nom(n)` à l\'affectation dans le corps.'],
                        sql: "class Capteur {\nprivate:\n    int id;\n    std::string nom;\npublic:\n    Capteur(int i, std::string n) : id(i), nom(n) {}\n};",
                        targetTab: 'code:CPP'
                    }
                ],
                'Intermédiaire': [
                    {
                        title: '1. Héritage public (: public Mere)',
                        desc: 'Une classe dérivée hérite des attributs et méthodes `public` et `protected` de sa classe mère.',
                        points: ['Appelle le constructeur de la classe mère dans la liste d\'initialisation.'],
                        sql: "class CapteurTemp : public Capteur {\nprivate:\n    std::string unite;\npublic:\n    CapteurTemp(int id, std::string u) : Capteur(id, \"DS18B20\"), unite(u) {}\n};",
                        targetTab: 'code:CPP'
                    },
                    {
                        title: '2. Polymorphisme dynamique (virtual & override)',
                        desc: 'Le mot-clé `virtual` dans la classe mère permet la liaison dynamique via un pointeur ou une référence.',
                        points: ['Ajoute `override` dans la classe fille pour que le compilateur vérifie la signature.'],
                        sql: "class Equipement {\npublic:\n    virtual void lire() const = 0;\n    virtual ~Equipement() = default;\n};",
                        targetTab: 'code:CPP'
                    }
                ],
                'Expert': [
                    {
                        title: '1. Pointeurs intelligents RAII (std::unique_ptr)',
                        desc: 'Évite `new` et `delete` manuels : `std::make_unique` libère automatiquement la mémoire à la sortie de portée.',
                        points: ['Indispensable pour stocker des objets polymorphiques dans un `std::vector<std::unique_ptr<Capteur>>`.'],
                        sql: "#include <memory>\nauto c = std::make_unique<CapteurTemp>(1, \"°C\");\nc->lire();",
                        targetTab: 'code:CPP'
                    }
                ]
            },
            'MICROPYTHON': {
                'Débutant': [
                    {
                        title: '1. Pilotage GPIO numérique (machine.Pin)',
                        desc: 'Le module `machine` donne accès au matériel du microcontrôleur (ESP32 / Raspberry Pi Pico).',
                        points: ['`Pin.OUT` configure une sortie (LED, relais) ; `Pin.IN` avec `Pin.PULL_UP` lit un bouton.'],
                        sql: "from machine import Pin\nimport time\n\nled = Pin(2, Pin.OUT)\nled.value(1)\ntime.sleep(0.5)\nled.value(0)",
                        targetTab: 'code:MICROPYTHON'
                    },
                    {
                        title: '2. Lecture analogique (ADC)',
                        desc: 'Sur ESP32, `ADC(Pin(34))` convertit une tension (0 à 3.3 V) en valeur numérique.',
                        points: ['`read_u16()` renvoie un entier normalisé sur 16 bits (`0` à `65535`).'],
                        sql: "from machine import Pin, ADC\n\ncapteur = ADC(Pin(34))\nvaleur = capteur.read_u16()\nprint(valeur)",
                        targetTab: 'code:MICROPYTHON'
                    }
                ],
                'Intermédiaire': [
                    {
                        title: '1. Signal PWM et bus I2C (Scan de capteurs)',
                        desc: '`PWM` module le rapport cyclique (`duty_u16`), tandis que `I2C` communique avec des capteurs comme le BMP280.',
                        points: ['`i2c.scan()` retourne la liste des adresses matérielles détectées sur le bus.'],
                        sql: "from machine import Pin, I2C\n\ni2c = I2C(0, scl=Pin(22), sda=Pin(21), freq=400000)\nperipheriques = i2c.scan()\nprint(peripheriques)",
                        targetTab: 'code:MICROPYTHON'
                    },
                    {
                        title: '2. Connexion Wi-Fi STA (network.WLAN)',
                        desc: 'En mode station (`STA_IF`), l\'ESP32 se connecte au point d\'accès Wi-Fi pour envoyer ses mesures.',
                        points: ['Active l\'interface avec `wlan.active(True)` avant `wlan.connect(ssid, mdp)`.'],
                        sql: "import network\n\nwlan = network.WLAN(network.STA_IF)\nwlan.active(True)\nwlan.connect(\"Labo_IoT\", \"secret123\")",
                        targetTab: 'code:MICROPYTHON'
                    }
                ],
                'Expert': [
                    {
                        title: '1. Interruptions matérielles (IRQ) & Timers',
                        desc: 'Une interruption (`irq`) déclenche immédiatement une fonction lors d\'un front montant ou descendant sans bloquer la boucle.',
                        points: ['Garde la fonction callback (`handler`) très courte et rapide.'],
                        sql: "from machine import Pin\n\nbouton = Pin(14, Pin.IN, Pin.PULL_UP)\nbouton.irq(trigger=Pin.IRQ_FALLING, handler=lambda p: print(\"Appui!\"))",
                        targetTab: 'code:MICROPYTHON'
                    }
                ]
            },
            'PYTHON': {
                'Débutant': [
                    {
                        title: '1. Fonctions typées et f-strings',
                        desc: 'Les annotations de type (`float`, `str`, `list`) clarifient le code, et les `f-strings` formatent proprement les chaînes.',
                        points: ['Utilise `def nom(param: type) -> type_retour:`.'],
                        sql: "def formater_mesure(capteur: str, val: float) -> str:\n    return f\"{capteur} : {val:.1f} °C\"",
                        targetTab: 'code:PYTHON'
                    },
                    {
                        title: '2. Listes et dictionnaires de données',
                        desc: 'Les dictionnaires (`dict`) associent des clés à des valeurs, parfaits pour représenter des enregistrements JSON ou IoT.',
                        points: ['Utilise `.get(\"cle\", defaut)` pour éviter une `KeyError`.'],
                        sql: "mesure = {\"capteur\": \"DHT22\", \"val\": 21.4}\nprint(mesure.get(\"capteur\"))",
                        targetTab: 'code:PYTHON'
                    }
                ],
                'Intermédiaire': [
                    {
                        title: '1. Compréhensions de listes et filtrage',
                        desc: 'Une compréhension de liste construit une nouvelle liste filtrée et transformée en une seule expression lisible.',
                        points: ['Syntaxe : `[expr for item in iterable if condition]`.'],
                        sql: "valeurs = [18.5, 26.2, 21.0, 29.8]\nalertes = [v for v in valeurs if v > 25.0]",
                        targetTab: 'code:PYTHON'
                    },
                    {
                        title: '2. Gestion de fichiers JSON avec contexte (with open)',
                        desc: 'Le bloc `with` garantit la fermeture automatique du fichier même en cas d\'exception.',
                        points: ['`json.dump(data, f)` écrit en JSON ; `json.load(f)` relit la structure Python.'],
                        sql: "import json\n\nwith open(\"log.json\", \"w\", encoding=\"utf-8\") as f:\n    json.dump({\"temp\": 22.1}, f)",
                        targetTab: 'code:PYTHON'
                    }
                ],
                'Expert': [
                    {
                        title: '1. Décorateurs et gestion d\'exceptions ciblée',
                        desc: 'Un décorateur enveloppe une fonction pour ajouter du logging, du chronométrage ou du contrôle d\'accès.',
                        points: ['Attrape toujours des exceptions précises (`ValueError`, `OSError`) plutôt qu\'un `except:` nu.'],
                        sql: "def convertir(texte: str) -> float:\n    try:\n        return float(texte)\n    except ValueError:\n        return 0.0",
                        targetTab: 'code:PYTHON'
                    }
                ]
            },
            'WEB': {
                'Débutant': [
                    {
                        title: '1. Structure HTML5 sémantique & Formulaires',
                        desc: 'Les balises sémantiques (`<header>`, `<main>`, `<section>`, `<article>`) structurent le document et améliorent l\'accessibilité.',
                        points: ['Associe toujours chaque `<label for="id">` à son `<input id="id">`.'],
                        sql: "<form id=\"formCapteur\">\n  <label for=\"nom\">Capteur</label>\n  <input id=\"nom\" name=\"nom\" type=\"text\" required>\n  <button type=\"submit\">Enregistrer</button>\n</form>",
                        targetTab: 'code:WEB'
                    },
                    {
                        title: '2. Mise en page moderne CSS Flexbox & Grid',
                        desc: '`display: flex` aligne sur un axe, tandis que `display: grid` organise une grille bidimensionnelle responsive.',
                        points: ['Utilise `gap` pour espacer proprement les éléments sans marges parasites.'],
                        sql: ".grille-cartes {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));\n  gap: 16px;\n}",
                        targetTab: 'code:WEB'
                    }
                ],
                'Intermédiaire': [
                    {
                        title: '1. Manipulation du DOM & Événements JS',
                        desc: 'Sélectionne les éléments avec `document.querySelector` et réagis aux actions via `addEventListener`.',
                        points: ['Préfère `textContent` à `innerHTML` pour injecter du texte utilisateur sans faille XSS.'],
                        sql: "const btn = document.querySelector('#btnMaj');\nconst aff = document.querySelector('#valeur');\nbtn.addEventListener('click', () => {\n  aff.textContent = '23.4 °C';\n});",
                        targetTab: 'code:WEB'
                    }
                ],
                'Expert': [
                    {
                        title: '1. Appels asynchrones Fetch API (async / await)',
                        desc: '`fetch()` interroge une API REST sans recharger la page. Vérifie toujours `res.ok` avant `res.json()`.',
                        points: ['Encadre l\'appel dans un bloc `try { ... } catch (err) { ... }`.'],
                        sql: "async function chargerMesures() {\n  const res = await fetch('/api/mesures');\n  if (!res.ok) throw new Error('Erreur HTTP');\n  const data = await res.json();\n  return data;\n}",
                        targetTab: 'code:WEB'
                    }
                ]
            },
            'PHPAJAX': {
                'Débutant': [
                    {
                        title: '1. Superglobales PHP et protection XSS (htmlspecialchars)',
                        desc: 'PHP récupère les données envoyées via `$_GET` ou `$_POST`. Échappe toujours les sorties HTML.',
                        points: ['`htmlspecialchars($val, ENT_QUOTES, \'UTF-8\')` neutralise les balises HTML injectées.'],
                        sql: "<?php\n$lieu = $_POST['emplacement'] ?? 'Salon';\necho htmlspecialchars($lieu, ENT_QUOTES, 'UTF-8');",
                        targetTab: 'code:PHPAJAX'
                    }
                ],
                'Intermédiaire': [
                    {
                        title: '1. Requêtes préparées PDO (Anti-Injection SQL)',
                        desc: 'Ne concatène jamais une variable utilisateur dans une requête SQL : utilise `prepare()` et `execute()`.',
                        points: ['Les marqueurs nommés `:id` ou positionnels `?` protègent intégralement contre les injections SQL.'],
                        sql: "<?php\n$stmt = $pdo->prepare('SELECT * FROM mesure WHERE num_Capteur = :id');\n$stmt->execute(['id' => $_GET['id']]);\n$lignes = $stmt->fetchAll(PDO::FETCH_ASSOC);",
                        targetTab: 'code:PHPAJAX'
                    },
                    {
                        title: '2. Endpoint PHP renvoyant du JSON pour AJAX',
                        desc: 'Pour dialoguer avec `fetch()` en JavaScript, PHP définit l\'en-tête `Content-Type: application/json` et utilise `json_encode()`.',
                        points: ['N\'affiche aucun HTML avant `header(\'Content-Type: application/json\')`.'],
                        sql: "<?php\nheader('Content-Type: application/json; charset=utf-8');\necho json_encode(['status' => 'ok', 'valeur' => 21.8]);",
                        targetTab: 'code:PHPAJAX'
                    }
                ],
                'Expert': [
                    {
                        title: '1. Dialogue complet AJAX POST JSON (JS Fetch → PHP)',
                        desc: 'Envoi de données JSON depuis JavaScript vers un script PHP qui lit `php://input` et répond en JSON.',
                        points: ['Côté PHP, `json_decode(file_get_contents(\'php://input\'), true)` décode le corps JSON.'],
                        sql: "fetch('api_capteur.php', {\n  method: 'POST',\n  headers: { 'Content-Type': 'application/json' },\n  body: JSON.stringify({ num_Capteur: 1, val_Mesure: 22.5 })\n}).then(r => r.json());",
                        targetTab: 'code:PHPAJAX'
                    }
                ]
            },
            'FLASK': {
                'Débutant': [
                    {
                        title: '1. Routes Flask et paramètres dynamiques',
                        desc: 'Le décorateur `@app.route(...)` associe une URL à une fonction Python qui retourne une réponse.',
                        points: ['Utilise `<int:id>` dans l\'URL pour typer automatiquement le paramètre reçu.'],
                        sql: "from flask import Flask\napp = Flask(__name__)\n\n@app.route('/capteur/<int:num>')\ndef detail_capteur(num):\n    return f'Capteur n°{num}'",
                        targetTab: 'code:FLASK'
                    },
                    {
                        title: '2. Syntaxe de base Jinja2 ({{ ... }} et {% ... %})',
                        desc: 'Jinja2 injecte les variables Python avec `{{ variable }}` et exécute les boucles/conditions avec `{% for ... %}`.',
                        points: ['Jinja2 échappe automatiquement le HTML dans `{{ ... }}` par sécurité.'],
                        sql: "<ul>\n{% for c in capteurs %}\n  <li>{{ c.nom }} ({{ c.emplacement }})</li>\n{% endfor %}\n</ul>",
                        targetTab: 'code:FLASK'
                    }
                ],
                'Intermédiaire': [
                    {
                        title: '1. Rendu de template (render_template) et Héritage Jinja2',
                        desc: '`render_template(\'page.html\', var=val)` passe des variables au template, qui peut hériter d\'un gabarit `base.html`.',
                        points: ['Utilise `{% extends "base.html" %}` et `{% block content %}...{% endblock %}`.'],
                        sql: "{% extends 'base.html' %}\n{% block content %}\n  <h1>Température : {{ temp }} °C</h1>\n{% endblock %}",
                        targetTab: 'code:FLASK'
                    },
                    {
                        title: '2. Méthodes HTTP GET / POST et formulaires (request)',
                        desc: 'Autorise `methods=[\'GET\', \'POST\']` sur la route et lis les champs envoyés via `request.form[\'champ\']`.',
                        points: ['Pense à importer `request` et `redirect` depuis `flask`.'],
                        sql: "@app.route('/ajouter', methods=['GET', 'POST'])\ndef ajouter():\n    if request.method == 'POST':\n        nom = request.form['nom']\n        return f'Ajouté : {nom}'",
                        targetTab: 'code:FLASK'
                    }
                ],
                'Expert': [
                    {
                        title: '1. API REST JSON avec Flask (jsonify & codes HTTP)',
                        desc: '`jsonify(...)` sérialise un dictionnaire Python avec le bon en-tête MIME `application/json` et un code statut (200, 201, 404).',
                        points: ['`request.get_json()` récupère directement le payload JSON envoyé par une requête AJAX `fetch()`.'],
                        sql: "from flask import jsonify, request\n\n@app.route('/api/mesures', methods=['POST'])\ndef api_ajout():\n    data = request.get_json()\n    return jsonify({'ok': True, 'recu': data}), 201",
                        targetTab: 'code:FLASK'
                    }
                ]
            }
        };

        let currentCourseDomain = 'SQL';
        let currentCourseLevel = 'Débutant';
        function renderCourses(level = currentCourseLevel, domain = currentCourseDomain) {
            currentCourseLevel = level;
            currentCourseDomain = domain;
            $('courseLvlSel').value = level;
            $('courseDomainSel').value = domain;
            $('courseTopDomSel').value = domain;
            document.querySelectorAll('.lvl-btn').forEach(b => b.classList.toggle('active', b.dataset.clvl === level));
            const box = $('courseCardsBox');
            box.replaceChildren();
            const list = COURSES[domain]?.[level] || [];
            list.forEach(lesson => {
                const card = document.createElement('article');
                card.className = 'lesson-card';
                const head = document.createElement('div');
                head.className = 'flex-bt';
                const h3 = document.createElement('strong'); h3.style.cssText = 'font-size:.94rem;color:var(--sky);'; h3.textContent = lesson.title;
                const tag = document.createElement('span'); tag.className = level === 'Débutant' ? 'pill ai' : (level === 'Intermédiaire' ? 'pill warn' : 'pill');
                tag.textContent = level;
                head.append(h3, tag);

                const desc = document.createElement('p'); desc.style.fontSize = '.85rem'; renderRichText(desc, lesson.desc);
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
                        $('codeEditor').value = lesson.sql;
                        $('codeEditor').focus();
                    } else if (lesson.targetTab === 'ddl') {
                        switchTab('ddl');
                        $('ddlEditor').value = lesson.sql;
                        $('ddlEditor').focus();
                    } else {
                        switchTab('sql');
                        $('editor').value = lesson.sql;
                        $('editor').focus();
                    }
                };
                actRow.appendChild(tryBtn);
                card.appendChild(actRow);
                box.appendChild(card);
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
                    { title: 'PDO Requête Préparée', code: "$stmt = $pdo->prepare('SELECT * FROM capteurs WHERE num_Capteur = :id');\n$stmt->execute(['id' => $id]);\n$res = $stmt->fetchAll();" },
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
                        prompt: 'Avec PDO (`$pdo`), prépare et exécute une requête sélectionnant toutes les mesures de `mesure` où `num_Capteur = :id` avec le paramètre `$_GET[\'id\']`.',
                        hint: 'Utilise `$stmt = $pdo->prepare(\'SELECT * FROM mesure WHERE num_Capteur = :id\'); $stmt->execute([\'id\' => $_GET[\'id\']]);`.',
                        solution: "<?php\n$stmt = $pdo->prepare('SELECT * FROM mesure WHERE num_Capteur = :id');\n$stmt->execute(['id' => $_GET['id']]);\n$rows = $stmt->fetchAll();",
                        rules: [/->prepare\s*\(/, /SELECT\s+\*\s+FROM\s+mesure\s+WHERE\s+num_Capteur\s*=\s*(?::id|\?)/i, /->execute\s*\(/]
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
                    { title: 'Route Flask + Template', code: "@app.route('/dashboard')\ndef dash():\n    return render_template('dash.html', titre='IoT')" },
                    { title: 'Boucle & Condition Jinja2', code: "{% for m in mesures %}\n  <li>{{ m.val_Mesure }}</li>\n{% endfor %}" }
                ],
                templates: [
                    () => ({
                        diff: 'Débutant',
                        prompt: 'Écris une route Flask `@app.route(\'/capteurs\')` qui appelle `render_template(\'capteurs.html\', liste=capteurs)`.',
                        hint: 'Décore la fonction avec `@app.route(\'/capteurs\')` et retourne `render_template(\'capteurs.html\', liste=capteurs)`.',
                        solution: "@app.route('/capteurs')\ndef afficher_capteurs():\n    return render_template('capteurs.html', liste=capteurs)",
                        rules: [/@app\.route\s*\(\s*['"]\/capteurs['"]\s*\)/, /def\s+\w+\s*\(\s*\)\s*:/, /return\s+render_template\s*\(\s*['"]capteurs\.html['"]/]
                    }),
                    () => ({
                        diff: 'Intermédiaire',
                        prompt: 'Écris un extrait de template **Jinja2** qui parcourt `capteurs` (`{% for c in capteurs %}`) et affiche `{{ c.nom_Capteur }}` dans une balise `<li>`, suivi de `{% endfor %}`.',
                        hint: 'Syntaxe Jinja2 : `{% for c in capteurs %}<li>{{ c.nom_Capteur }}</li>{% endfor %}`.',
                        solution: "<ul>\n{% for c in capteurs %}\n  <li>{{ c.nom_Capteur }}</li>\n{% endfor %}\n</ul>",
                        rules: [/\{%\s*for\s+c\s+in\s+capteurs\s*%\}/, /\{\{\s*c\.nom_Capteur\s*\}\}/, /\{%\s*endfor\s*%\}/]
                    }),
                    () => ({
                        diff: 'Expert',
                        prompt: 'Crée une route API Flask `@app.route(\'/api/mesure\', methods=[\'POST\'])` qui lit `data = request.get_json()` et retourne `jsonify({\'recu\': data}), 201`.',
                        hint: 'Pense à `methods=[\'POST\']`, `request.get_json()` et `return jsonify(...), 201`.',
                        solution: "@app.route('/api/mesure', methods=['POST'])\ndef creer_mesure():\n    data = request.get_json()\n    return jsonify({'recu': data}), 201",
                        rules: [/@app\.route\s*\(\s*['"]\/api\/mesure['"]\s*,\s*methods\s*=\s*\[\s*['"]POST['"]\s*\]\s*\)/, /request\.get_json\s*\(\s*\)/, /return\s+jsonify\s*\(/, /201/]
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
            $('codeRefTitle').textContent = cfg.refTitle;
            $('codeRefTag').textContent = cfg.label;
            const body = $('codeRefBody');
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
    const details = Array.isArray(data.details)
        ? data.details.join(' | ')
        : '';

    throw new Error(
        [data.error, details].filter(Boolean).join(' — ')
        || `API IQ Lab HTTP ${response.status}`
    );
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
            const diffFilter = $('codeDiffSel').value;
            $('regenCodeBtn').disabled = true;
            $('regenCodeIcon').classList.add('spin');
            let ex = null;
            try { ex = await fetchGeminiCodeExercise(activeCodeDomain, diffFilter); } catch (_) { /* Secours local ci-dessous. */ }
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
            $('cDomPill').textContent = cfg.label;
            $('cDiffPill').textContent = ex.diff;
            $('cDiffPill').className = ex.diff === 'Débutant' ? 'pill ai' : (ex.diff === 'Intermédiaire' ? 'pill warn' : 'pill');
            $('cEnginePill').textContent = ex.engine;
            renderRichText($('codePromptBox'), ex.prompt);
            $('codeStatusLbl').textContent = 'À résoudre';
            $('codeStatusLbl').style.color = 'var(--tx2)';
            $('codeHintBox').classList.add('hidden');
            $('codeFbBox').classList.add('hidden');
            $('codeEditor').value = '';
            $('codeEditor').placeholder = cfg.placeholder;
            $('regenCodeBtn').disabled = false;
            $('regenCodeIcon').classList.remove('spin');
        }

        function showCodeFeedback(type, title, msg, solText = '') {
            const box = $('codeFbBox');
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
            const raw = $('codeEditor').value;
            if (!raw.trim()) return showCodeFeedback('ko', 'Éditeur vide', 'Écris ton code avant de lancer la validation.');
            const rules = curCodeEx?.rules || [];
            const passed = rules.length ? rules.every(rx => rx.test(raw)) : raw.trim().length > 10;
            if (passed) {
                const xpGain = curCodeEx.diff === 'Expert' ? 30 : (curCodeEx.diff === 'Intermédiaire' ? 20 : 15);
                if (!codeSolved) { codeSolved = true; stats.ok++; stats.tot++; stats.streak++; stats.xp += xpGain; saveStats(); }
                $('codeStatusLbl').textContent = '✓ Validé';
                $('codeStatusLbl').style.color = 'var(--ok)';
                showCodeFeedback('ok', `✅ Code validé ! (+${xpGain} XP)`, 'Tous les éléments structurels et syntaxiques attendus sont présents. Compare avec la solution de référence ci-dessous :', curCodeEx.solution);
            } else {
                stats.tot++; stats.streak = 0; saveStats();
                $('codeStatusLbl').textContent = '✗ À corriger';
                $('codeStatusLbl').style.color = 'var(--ko)';
                showCodeFeedback('ko', '❌ Structure incomplète', `Il manque un mot-clé, un symbole ou une instruction attendue. Indice : ${curCodeEx.hint}`);
            }
        }

        function openCodeDomain(domKey) {
            activeCodeDomain = CODE_DOMAINS[domKey] ? domKey : 'CPP';
            $('codeDomQuickSel').value = activeCodeDomain;
            switchTab('code');
            document.querySelectorAll('#codeDomainsNav .domain-btn').forEach(b => {
                b.classList.toggle('active', b.dataset.cdom === activeCodeDomain);
            });
            $('codeKwBar').replaceChildren();
            attachKwBar('codeKwBar', 'codeEditor', CODE_DOMAINS[activeCodeDomain].keywords);
            renderCodeReference(activeCodeDomain);
            regenerateCodeExercise();
        }

        /* =====================================================================
           4. PERSISTANCE, THÈMES, SCHÉMA & MOTEUR SQL
           ===================================================================== */
        function saveStats() {
            try { localStorage.setItem(ST_STATS, JSON.stringify(stats)); } catch (_) {}
            updateHeader();
        }

        function applyTheme(t) {
            const safe = VALID_THEMES.includes(t) ? t : 'nuit-ardoise';
            uiPrefs.theme = safe;
            if (safe === 'nuit-ardoise') document.documentElement.removeAttribute('data-theme');
            else document.documentElement.setAttribute('data-theme', safe);
            $('themeSel').value = safe;
            try { localStorage.setItem(ST_UI, JSON.stringify(uiPrefs)); } catch (_) {}
        }

        function applyUiPrefs() {
            document.documentElement.style.setProperty('--ui-scale', String(uiPrefs.scale / 100));
            document.documentElement.style.setProperty('--font-size', `${uiPrefs.font}px`);
            document.documentElement.style.setProperty('--code-size', `${Math.max(12, uiPrefs.font - 1.5)}px`);
            $('scaleRange').value = String(uiPrefs.scale);
            $('scaleVal').textContent = `${uiPrefs.scale}%`;
            $('fontRange').value = String(uiPrefs.font);
            $('fontVal').textContent = `${uiPrefs.font}px`;
            $('examChk').checked = Boolean(uiPrefs.examMode);
            const sb = $('leftSidebar');
            sb.classList.toggle('collapsed', Boolean(uiPrefs.sidebarCollapsed));
            $('sbToggleBtn').textContent = uiPrefs.sidebarCollapsed ? '»' : '«';
            $('sbToggleBtn').setAttribute('aria-expanded', String(!uiPrefs.sidebarCollapsed));
            try { localStorage.setItem(ST_UI, JSON.stringify(uiPrefs)); } catch (_) {}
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
            const onSql = !$('sqlView').classList.contains('hidden');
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
                const rows = DB_ROWS[meta.name] || [];
                const cols = Object.keys(rows[0] || {});
                const hr = tbl.createTHead().insertRow();
                cols.forEach(c => { const th = document.createElement('th'); th.textContent = c; hr.appendChild(th); });
                const tb = tbl.createTBody();
                rows.forEach(r => {
                    const tr = tb.insertRow();
                    cols.forEach(c => {
                        const td = tr.insertCell();
                        const v = r[c];
                        td.textContent = typeof v === 'string' && !/^\d{4}-/.test(v) ? `'${v}'` : String(v);
                        if (typeof v === 'number') td.style.color = 'var(--warn)';
                        else if (typeof v === 'string' && !/^\d{4}-/.test(v)) td.style.color = 'var(--ok)';
                    });
                });
                wrap.appendChild(tbl);
                card.append(top, sig, wrap);
                body.appendChild(card);
            });
        }

        const LIEUX = ['Salon', 'Cuisine', 'Bureau', 'Garage', 'Chambre', 'Cave', 'Serre'];
        const NOMS_CAP = ['BMP280', 'DHT22', 'DS18B20', 'BME680', 'SHT31'];
        const LOCAL_TEMPLATES = [
            () => { const t = pick(['capteurs', 'mesure', 'mesurandes']); return { concept: 'SELECT', diff: 'Débutant', prompt: `Affiche toutes les colonnes et toutes les lignes de la table \`${t}\`.`, hint: `Utilise \`SELECT * FROM ${t};\`.`, solution: `SELECT * FROM ${t};` }; },
            () => { const [c1, c2] = pick([['nom_Capteur', 'emplacement'], ['num_Capteur', 'nom_Capteur'], ['num_Capteur', 'emplacement']]); return { concept: 'SELECT', diff: 'Débutant', prompt: `Dans \`capteurs\`, affiche uniquement \`${c1}\` et \`${c2}\`.`, hint: `Sépare les colonnes par une virgule : \`SELECT ${c1}, ${c2} FROM capteurs;\`.`, solution: `SELECT ${c1}, ${c2} FROM capteurs;` }; },
            () => { const [c1, c2] = pick([['date_Mesure', 'val_Mesure'], ['id_mesure', 'val_Mesure'], ['num_Capteur', 'val_Mesure']]); return { concept: 'SELECT', diff: 'Débutant', prompt: `Dans \`mesure\`, affiche uniquement \`${c1}\` et \`${c2}\`.`, hint: `Écris \`SELECT ${c1}, ${c2} FROM mesure;\`.`, solution: `SELECT ${c1}, ${c2} FROM mesure;` }; },
            () => ({ concept: 'SELECT', diff: 'Intermédiaire', prompt: 'Dans `capteurs`, affiche la liste des `emplacement` sans aucun doublon.', hint: 'Place `DISTINCT` juste après `SELECT`.', solution: 'SELECT DISTINCT emplacement FROM capteurs;' }),
            () => { const l = pick(LIEUX); return { concept: 'WHERE', diff: 'Débutant', prompt: `Dans \`capteurs\`, affiche les capteurs situés dans \`'${l}'\`.`, hint: `Entoure le texte de guillemets simples : \`WHERE emplacement = '${l}'\`.`, solution: `SELECT * FROM capteurs WHERE emplacement = '${l}';` }; },
            () => { const l = pick(LIEUX); return { concept: 'WHERE', diff: 'Débutant', prompt: `Dans \`capteurs\`, affiche les capteurs qui ne sont pas dans \`'${l}'\`.`, hint: `Utilise \`!=\` ou \`<>\` : \`WHERE emplacement != '${l}'\`.`, solution: `SELECT * FROM capteurs WHERE emplacement != '${l}';`, alts: [`SELECT * FROM capteurs WHERE emplacement <> '${l}';`] }; },
            () => { const op = pick(['>', '>=', '<', '<=']), v = pick([18, 20, 22, 25, 1000]); return { concept: 'WHERE', diff: 'Débutant', prompt: `Dans \`mesure\`, affiche les lignes où \`val_Mesure\` \`${op}\` \`${v}\`.`, hint: `Les nombres s'écrivent sans guillemets : \`WHERE val_Mesure ${op} ${v}\`.`, solution: `SELECT * FROM mesure WHERE val_Mesure ${op} ${v};` }; },
            () => { const id = pick([1, 2, 3]), v = pick([15, 18, 20, 22]); return { concept: 'WHERE', diff: 'Intermédiaire', prompt: `Dans \`mesure\`, affiche les mesures du capteur \`num_Capteur = ${id}\` avec \`val_Mesure > ${v}\`.`, hint: `Relie les deux conditions avec \`AND\`.`, solution: `SELECT * FROM mesure WHERE num_Capteur = ${id} AND val_Mesure > ${v};`, alts: [`SELECT * FROM mesure WHERE val_Mesure > ${v} AND num_Capteur = ${id};`] }; },
            () => { const [lo, hi] = pick([[15, 22], [18, 25], [20, 30]]); return { concept: 'WHERE', diff: 'Débutant', prompt: `Dans \`mesure\`, affiche les mesures dont \`val_Mesure\` est comprise entre \`${lo}\` et \`${hi}\` inclus.`, hint: `Utilise \`BETWEEN ${lo} AND ${hi}\`.`, solution: `SELECT * FROM mesure WHERE val_Mesure BETWEEN ${lo} AND ${hi};` }; },
            () => { const p = pick(['BMP%', 'BME%', 'DS%']); return { concept: 'WHERE', diff: 'Intermédiaire', prompt: `Dans \`capteurs\`, affiche les capteurs dont \`nom_Capteur\` commence par \`${p.replace('%', '')}\`.`, hint: `Utilise \`LIKE '${p}'\`.`, solution: `SELECT * FROM capteurs WHERE nom_Capteur LIKE '${p}';` }; },
            () => { const [a, b] = pick([[1, 2], [1, 3], [2, 3]]); return { concept: 'WHERE', diff: 'Débutant', prompt: `Dans \`mesure\`, affiche les mesures des capteurs \`${a}\` ou \`${b}\` avec \`IN\`.`, hint: `Écris \`WHERE num_Capteur IN (${a}, ${b})\`.`, solution: `SELECT * FROM mesure WHERE num_Capteur IN (${a}, ${b});`, alts: [`SELECT * FROM mesure WHERE num_Capteur IN (${b}, ${a});`] }; },
            () => { const col = pick(['val_Mesure', 'id_mesure']), dir = pick(['ASC', 'DESC']); return { concept: 'ORDER BY', diff: 'Débutant', prompt: `Dans \`mesure\`, affiche toutes les colonnes triées par \`${col}\` en ordre \`${dir}\`.`, hint: `Ajoute \`ORDER BY ${col} ${dir}\` en fin de requête.`, solution: `SELECT * FROM mesure ORDER BY ${col} ${dir};`, alts: dir === 'ASC' ? [`SELECT * FROM mesure ORDER BY ${col};`] : [] }; },
            () => { const n = pick([1, 2, 3]); return { concept: 'ORDER BY', diff: 'Intermédiaire', prompt: `Dans \`mesure\`, affiche les \`${n}\` mesure(s) ayant la plus grande \`val_Mesure\`.`, hint: `Combine \`ORDER BY val_Mesure DESC\` et \`LIMIT ${n}\`.`, solution: `SELECT * FROM mesure ORDER BY val_Mesure DESC LIMIT ${n};` }; },
            () => { const t = pick(['capteurs', 'mesure', 'mesurandes']); return { concept: 'Agrégation', diff: 'Débutant', prompt: `Compte le nombre total de lignes dans la table \`${t}\`.`, hint: `Utilise \`SELECT COUNT(*) FROM ${t};\`.`, solution: `SELECT COUNT(*) FROM ${t};` }; },
            () => { const fn = pick(['MIN', 'MAX', 'AVG']); return { concept: 'Agrégation', diff: 'Débutant', prompt: `Calcule \`${fn}(val_Mesure)\` sur l'ensemble de la table \`mesure\`.`, hint: `Écris \`SELECT ${fn}(val_Mesure) FROM mesure;\`.`, solution: `SELECT ${fn}(val_Mesure) FROM mesure;` }; },
            () => { const id = pick([1, 2, 3]); return { concept: 'Agrégation', diff: 'Intermédiaire', prompt: `Calcule la moyenne \`AVG(val_Mesure)\` pour le capteur \`num_Capteur = ${id}\`.`, hint: `Ajoute \`WHERE num_Capteur = ${id}\` après \`FROM mesure\`.`, solution: `SELECT AVG(val_Mesure) FROM mesure WHERE num_Capteur = ${id};` }; },
            () => ({ concept: 'JOIN', diff: 'Intermédiaire', prompt: 'Affiche `nom_Capteur`, `val_Mesure` et `date_Mesure` en joignant `mesure` et `capteurs`.', hint: 'Utilise `INNER JOIN capteurs ON mesure.num_Capteur = capteurs.num_Capteur`.', solution: 'SELECT nom_Capteur, val_Mesure, date_Mesure FROM mesure INNER JOIN capteurs ON mesure.num_Capteur = capteurs.num_Capteur;', alts: ['SELECT nom_Capteur, val_Mesure, date_Mesure FROM mesure JOIN capteurs ON mesure.num_Capteur = capteurs.num_Capteur;'] }),
            () => ({ concept: 'JOIN', diff: 'Intermédiaire', prompt: 'Affiche `lib_Mesure`, `val_Mesure` et `unite_Mesurandes` en joignant `mesure` et `mesurandes`.', hint: 'Relie `mesure.num_Mesure = mesurandes.num_Mesure`.', solution: 'SELECT lib_Mesure, val_Mesure, unite_Mesurandes FROM mesure INNER JOIN mesurandes ON mesure.num_Mesure = mesurandes.num_Mesure;', alts: ['SELECT lib_Mesure, val_Mesure, unite_Mesurandes FROM mesure JOIN mesurandes ON mesure.num_Mesure = mesurandes.num_Mesure;'] }),
            () => ({ concept: 'GROUP BY', diff: 'Intermédiaire', prompt: 'Dans `mesure`, affiche pour chaque `num_Capteur` le nombre de mesures `COUNT(*)`.', hint: 'Regroupe avec `GROUP BY num_Capteur`.', solution: 'SELECT num_Capteur, COUNT(*) FROM mesure GROUP BY num_Capteur;' }),
            () => ({ concept: 'GROUP BY', diff: 'Intermédiaire', prompt: 'Dans `mesure`, affiche pour chaque `num_Mesure` la moyenne `AVG(val_Mesure)`.', hint: 'Regroupe avec `GROUP BY num_Mesure`.', solution: 'SELECT num_Mesure, AVG(val_Mesure) FROM mesure GROUP BY num_Mesure;' }),
            () => { const nom = pick(NOMS_CAP), lieu = pick(LIEUX); return { concept: 'DML', diff: 'Débutant', prompt: `Dans \`capteurs (nom_Capteur, emplacement)\`, ajoute \`'${nom}'\` dans \`'${lieu}'\`.`, hint: `Syntaxe : \`INSERT INTO capteurs (nom_Capteur, emplacement) VALUES ('${nom}', '${lieu}');\`.`, solution: `INSERT INTO capteurs (nom_Capteur, emplacement) VALUES ('${nom}', '${lieu}');` }; },
            () => { const id = pick([1, 2, 3, 4]), lieu = pick(LIEUX); return { concept: 'DML', diff: 'Débutant', prompt: `Dans \`capteurs\`, déplace le capteur \`num_Capteur = ${id}\` vers \`'${lieu}'\`.`, hint: `Utilise \`UPDATE capteurs SET emplacement = '${lieu}' WHERE num_Capteur = ${id};\`.`, solution: `UPDATE capteurs SET emplacement = '${lieu}' WHERE num_Capteur = ${id};` }; },
            () => { const id = pick([14, 27, 42, 68]); return { concept: 'DML', diff: 'Débutant', prompt: `Dans \`mesure\`, supprime la ligne où \`id_mesure = ${id}\`.`, hint: `N'oublie pas le \`WHERE\` : \`DELETE FROM mesure WHERE id_mesure = ${id};\`.`, solution: `DELETE FROM mesure WHERE id_mesure = ${id};` }; }
        ];

        async function fetchGeminiExercise(diff, concept) {
            const parsed = await requestHybridAI({ type: 'sql', diff, concept });
            if (!parsed.prompt || !parsed.solution) throw new Error('Exercice incomplet');
            return parsed;
        }

        async function regenerate() {
            const diff = $('diffSel').value, concept = $('conceptSel').value;
            $('regenBtn').disabled = true;
            $('regenIcon').classList.add('spin');
            let ex = null;
            try {
    ex = await fetchGeminiExercise(diff, concept);
} catch (error) {
    console.error('Erreur IA :', error);
    $('alertTxt').textContent = `IA indisponible : ${error.message}. Bascule sur le moteur local.`;
                $('alertBar').classList.remove('hidden');
            }
            if (!ex) {
                let tries = 0;
                do {
                    const candidate = pick(LOCAL_TEMPLATES)();
                    if ((diff === 'Toutes' || candidate.diff === diff) && (concept === 'Toutes' || candidate.concept === concept)) ex = candidate;
                    tries++;
                } while ((!ex || ex.prompt === lastSig) && tries < 60);
                if (!ex) ex = pick(LOCAL_TEMPLATES)();
                ex.engine = 'Local';
            }
            cur = ex;
            lastSig = ex.prompt;
            solved = false;
            $('bConcept').textContent = ex.concept;
            $('bDiff').textContent = ex.diff;
            $('bEngine').textContent = ex.engine;
            renderRichText($('promptBox'), ex.prompt);
            $('statusLbl').textContent = 'À résoudre';
            $('statusLbl').style.color = 'var(--tx2)';
            $('hintBox').classList.add('hidden');
            $('fbBox').classList.add('hidden');
            $('editor').value = '';
            $('regenBtn').disabled = false;
            $('regenIcon').classList.remove('spin');
            startExamTimer();
        }

        /* =====================================================================
           5. EXÉCUTION EN MÉMOIRE & VALIDATION SQL
           ===================================================================== */
        const COL_MAP = { num_capteur: 'num_Capteur', nom_capteur: 'nom_Capteur', emplacement: 'emplacement', id_mesure: 'id_mesure', num_mesure: 'num_Mesure', date_mesure: 'date_Mesure', val_mesure: 'val_Mesure', lib_mesure: 'lib_Mesure', unite_mesurandes: 'unite_Mesurandes' };
        const resolveCol = (expr) => { const clean = expr.trim().replace(/^["'`]|["'`]$/g, ''); const bare = clean.includes('.') ? clean.split('.').pop() : clean; return COL_MAP[bare.toLowerCase()] || bare; };
        const parseLit = (tok) => { const t = tok.trim(); const m = t.match(/^'(.*)'$/s) || t.match(/^"(.*)"$/s); if (m) return m[1]; return /^-?\d+(?:\.\d+)?$/.test(t) ? Number(t) : t; };

        function cmpVal(a, b, op) {
            if (typeof a === 'number' || typeof b === 'number') {
                const na = Number(a), nb = Number(b);
                if (!Number.isNaN(na) && !Number.isNaN(nb)) {
                    if (op === '=') return na === nb; if (op === '!=' || op === '<>') return na !== nb;
                    if (op === '>') return na > nb; if (op === '>=') return na >= nb; if (op === '<') return na < nb; if (op === '<=') return na <= nb;
                }
            }
            const sa = String(a ?? ''), sb = String(b ?? '');
            if (op === '=') return sa.toLowerCase() === sb.toLowerCase(); if (op === '!=' || op === '<>') return sa.toLowerCase() !== sb.toLowerCase();
            if (op === '>') return sa > sb; if (op === '>=') return sa >= sb; if (op === '<') return sa < sb; if (op === '<=') return sa <= sb;
            return false;
        }

        function matchCond(row, cond) {
            const c = cond.trim();
            if (!c) return true;
            let m = c.match(/^([a-zA-Z0-9_.]+)\s+BETWEEN\s+(.+?)\s+AND\s+(.+)$/i);
            if (m) { const v = Number(row[resolveCol(m[1])]), lo = Number(parseLit(m[2])), hi = Number(parseLit(m[3])); return !Number.isNaN(v) && v >= lo && v <= hi; }
            m = c.match(/^([a-zA-Z0-9_.]+)\s+IN\s*\((.+)\)$/i);
            if (m) { const v = row[resolveCol(m[1])]; return m[2].split(',').some(item => cmpVal(v, parseLit(item), '=')); }
            m = c.match(/^([a-zA-Z0-9_.]+)\s+LIKE\s+(['"].*?['"])$/i);
            if (m) { const v = String(row[resolveCol(m[1])] ?? '').toLowerCase(); const pat = String(parseLit(m[2])).toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.'); return new RegExp(`^${pat}$`).test(v); }
            m = c.match(/^([a-zA-Z0-9_.]+)\s*(!=|<>|>=|<=|=|>|<)\s*(.+)$/);
            if (m) return cmpVal(row[resolveCol(m[1])], parseLit(m[3]), m[2]);
            return true;
        }
        const matchWhere = (row, w) => !w || w.split(/\s+OR\s+/i).some(orP => orP.split(/\s+AND\s+/i).every(c => matchCond(row, c)));

        function applyOrderLimit(rows, orderClause, limitClause) {
            let out = [...rows];
            if (orderClause) {
                const m = orderClause.trim().match(/^([a-zA-Z0-9_.]+)(?:\s+(ASC|DESC))?$/i);
                if (m) {
                    const col = resolveCol(m[1]), desc = (m[2] || 'ASC').toUpperCase() === 'DESC';
                    out.sort((a, b) => { const d = (typeof a[col] === 'number' && typeof b[col] === 'number') ? a[col] - b[col] : String(a[col] ?? '').localeCompare(String(b[col] ?? ''), 'fr'); return desc ? -d : d; });
                }
            }
            if (limitClause) { const n = parseInt(limitClause.trim(), 10); if (!Number.isNaN(n) && n >= 0) out = out.slice(0, n); }
            return out;
        }

        function evalSelect(sql) {
            const clean = sql.trim().replace(/;+\s*$/, '');
            const m = clean.match(/^SELECT\s+(DISTINCT\s+)?(.+?)\s+FROM\s+([a-zA-Z0-9_]+)(?:\s+(?:INNER\s+)?JOIN\s+([a-zA-Z0-9_]+)\s+ON\s+(.+?))?(?:\s+WHERE\s+(.+?))?(?:\s+GROUP\s+BY\s+(.+?))?(?:\s+ORDER\s+BY\s+(.+?))?(?:\s+LIMIT\s+(\d+))?$/i);
            if (!m) return null;
            const [, distKw, selRaw, t1, t2, onRaw, whereRaw, grpRaw, ordRaw, limRaw] = m;
            const base1 = DB_ROWS[t1.toLowerCase()];
            if (!base1) return null;
            let rows = base1.map(r => ({ ...r }));
            if (t2) {
                const base2 = DB_ROWS[t2.toLowerCase()];
                if (!base2) return null;
                const onMatch = onRaw?.match(/([a-zA-Z0-9_.]+)\s*=\s*([a-zA-Z0-9_.]+)/);
                const k1 = onMatch ? resolveCol(onMatch[1]) : 'num_Capteur', k2 = onMatch ? resolveCol(onMatch[2]) : k1;
                const joined = [];
                for (const r1 of rows) for (const r2 of base2) if (r1[k1] !== undefined && r1[k1] === r2[k2]) joined.push({ ...r2, ...r1 });
                rows = joined;
            }
            if (whereRaw) rows = rows.filter(r => matchWhere(r, whereRaw));
            const items = selRaw.split(',').map(s => s.trim());
            const aggMatch = items.length === 1 && !grpRaw && items[0].match(/^(COUNT|AVG|MIN|MAX|SUM)\s*\(\s*(\*|[^\s)]+)\s*\)$/i);
            if (aggMatch) {
                const fn = aggMatch[1].toUpperCase(), arg = aggMatch[2];
                let val = 0;
                if (fn === 'COUNT') val = arg === '*' ? rows.length : rows.filter(r => r[resolveCol(arg)] != null).length;
                else {
                    const nums = rows.map(r => Number(r[resolveCol(arg)])).filter(n => !Number.isNaN(n));
                    const sum = nums.reduce((a, b) => a + b, 0);
                    val = !nums.length ? 0 : (fn === 'MIN' ? Math.min(...nums) : (fn === 'MAX' ? Math.max(...nums) : (fn === 'AVG' ? Math.round((sum / nums.length) * 100) / 100 : sum)));
                }
                return { kind: 'scalar', label: `${fn}(${arg})`, value: val, count: rows.length };
            }
            if (grpRaw) {
                const gCol = resolveCol(grpRaw), groups = new Map();
                for (const r of rows) { const k = r[gCol]; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
                const outRows = [];
                for (const [gVal, grpRows] of groups.entries()) {
                    const obj = {};
                    for (const it of items) {
                        const am = it.match(/^(COUNT|AVG|MIN|MAX|SUM)\s*\(\s*(\*|[^\s)]+)\s*\)$/i);
                        if (am) {
                            const fn = am[1].toUpperCase(), arg = am[2];
                            if (fn === 'COUNT') obj[it] = grpRows.length;
                            else { const nums = grpRows.map(x => Number(x[resolveCol(arg)])).filter(n => !Number.isNaN(n)); const sum = nums.reduce((a, b) => a + b, 0); obj[it] = fn === 'AVG' ? Math.round((sum / (nums.length || 1)) * 100) / 100 : (fn === 'MIN' ? Math.min(...nums) : Math.max(...nums)); }
                        } else obj[resolveCol(it)] = gVal;
                    }
                    outRows.push(obj);
                }
                const finalRows = applyOrderLimit(outRows, ordRaw, limRaw);
                return { kind: 'table', cols: finalRows.length ? Object.keys(finalRows[0]) : items.map(resolveCol), rows: finalRows };
            }
            rows = applyOrderLimit(rows, ordRaw, limRaw);
            const cols = items.length === 1 && items[0] === '*' ? Object.keys(rows[0] || base1[0] || {}) : items.map(resolveCol);
            let outRows = rows.map(r => { const obj = {}; cols.forEach(c => { obj[c] = r[c] ?? null; }); return obj; });
            if (distKw) { const seen = new Set(); outRows = outRows.filter(r => { const k = JSON.stringify(r); if (seen.has(k)) return false; seen.add(k); return true; }); }
            return { kind: 'table', cols, rows: outRows };
        }

        function evalDML(sql) {
            const clean = sql.trim().replace(/;+\s*$/, '');
            let m = clean.match(/^INSERT\s+INTO\s+([a-zA-Z0-9_]+)\s*\(([^)]+)\)\s*VALUES\s*\(([^)]+)\)$/i);
            if (m && DB_ROWS[m[1].toLowerCase()]) {
                const t = m[1].toLowerCase(), copy = DB_ROWS[t].map(r => ({ ...r })), cols = m[2].split(',').map(resolveCol), vals = m[3].split(',').map(parseLit), newRow = {};
                cols.forEach((c, i) => { newRow[c] = vals[i] ?? null; });
                copy.push(newRow);
                return { kind: 'dml', summary: `1 ligne ajoutée dans \`${t}\` (simulation en mémoire).`, cols: Object.keys(copy[0]), rows: copy.slice(-4) };
            }
            m = clean.match(/^UPDATE\s+([a-zA-Z0-9_]+)\s+SET\s+(.+?)(?:\s+WHERE\s+(.+))?$/i);
            if (m && DB_ROWS[m[1].toLowerCase()]) {
                const t = m[1].toLowerCase(), copy = DB_ROWS[t].map(r => ({ ...r })), sets = m[2].split(',').map(p => { const [k, v] = p.split('='); return [resolveCol(k), parseLit(v)]; });
                let touched = 0;
                copy.forEach(r => { if (!m[3] || matchWhere(r, m[3])) { sets.forEach(([k, v]) => { r[k] = v; }); touched++; } });
                return { kind: 'dml', summary: `${touched} ligne(s) mise(s) à jour dans \`${t}\` (simulation en mémoire).`, cols: Object.keys(copy[0]), rows: copy };
            }
            m = clean.match(/^DELETE\s+FROM\s+([a-zA-Z0-9_]+)(?:\s+WHERE\s+(.+))?$/i);
            if (m && DB_ROWS[m[1].toLowerCase()]) {
                const t = m[1].toLowerCase(), before = DB_ROWS[t].length, copy = DB_ROWS[t].filter(r => m[2] ? !matchWhere(r, m[2]) : false);
                return { kind: 'dml', summary: `${before - copy.length} ligne(s) supprimée(s) de \`${t}\` (simulation en mémoire).`, cols: copy.length ? Object.keys(copy[0]) : Object.keys(DB_ROWS[t][0]), rows: copy };
            }
            return null;
        }

        function renderExpectedResult(container, sql) {
            const exec = /^\s*SELECT\b/i.test(sql) ? evalSelect(sql) : evalDML(sql);
            const box = document.createElement('div');
            box.className = 'res-box';
            const head = document.createElement('div');
            head.className = 'res-head';
            const title = document.createElement('span'); title.textContent = '📊 Résultat attendu sur la base';
            const badge = document.createElement('span'); badge.className = 'pill';
            badge.textContent = exec?.kind === 'table' ? `${exec.rows.length} ligne(s)` : (exec?.kind === 'scalar' ? 'Valeur agrégée' : 'Simulation');
            head.append(title, badge);
            box.appendChild(head);
            if (!exec) { const p = document.createElement('p'); p.className = 'res-note'; p.textContent = 'Aperçu non disponible pour cette variante ; reportez-vous à la solution ci-dessus.'; box.appendChild(p); container.appendChild(box); return; }
            if (exec.kind === 'scalar') {
                const note = document.createElement('p'); note.className = 'res-note'; note.textContent = `${exec.label} calculé sur ${exec.count} ligne(s) correspondante(s) :`;
                const pill = document.createElement('span'); pill.className = 'scalar-pill'; pill.textContent = String(exec.value);
                box.append(note, pill); container.appendChild(box); return;
            }
            if (exec.summary) { const sum = document.createElement('p'); sum.className = 'res-note'; renderRichText(sum, exec.summary); box.appendChild(sum); }
            const wrap = document.createElement('div'); wrap.className = 'tbl-wrap';
            const tbl = document.createElement('table');
            const hr = tbl.createTHead().insertRow();
            exec.cols.forEach(c => { const th = document.createElement('th'); th.textContent = c; hr.appendChild(th); });
            const tbody = tbl.createTBody();
            if (!exec.rows.length) {
                const td = tbody.insertRow().insertCell(); td.colSpan = Math.max(1, exec.cols.length); td.style.color = 'var(--tx2)'; td.textContent = 'Aucune ligne retournée';
            } else {
                exec.rows.forEach(r => { const tr = tbody.insertRow(); exec.cols.forEach(c => { const td = tr.insertCell(); const v = r[c]; td.textContent = v == null ? 'NULL' : String(v); if (typeof v === 'number') td.style.color = 'var(--warn)'; }); });
            }
            wrap.appendChild(tbl); box.appendChild(wrap); container.appendChild(box);
        }

        function normSQL(raw) {
            const lits = [];
            let s = raw.trim().replace(/;+\s*$/, '').replace(/(['"])((?:\\.|(?!\1).)*)\1/g, (_, __, b) => { lits.push(`'${b}'`); return `__L${lits.length - 1}__`; });
            s = s.replace(/\s+/g, ' ').replace(/\s*([(),=<>!+\-*/]+)\s*/g, ' $1 ').replace(/>\s+=/g, '>=').replace(/<\s+=/g, '<=').replace(/!\s+=/g, '!=').replace(/<\s+>/g, '<>').replace(/\s+/g, ' ').trim().toLowerCase();
            lits.forEach((v, i) => { s = s.replace(`__l${i}__`, v); });
            return s;
        }

        function diagnose(raw) {
            const l = raw.toLowerCase().trim();
            if (l.startsWith('select') && !/\bfrom\b/.test(l)) return 'Il manque `FROM` suivi du nom de la table (`capteurs`, `mesure` ou `mesurandes`).';
            if (!/\b(capteurs|mesure|mesurandes)\b/.test(l)) return 'Table inconnue : utilise uniquement `capteurs`, `mesure` ou `mesurandes`.';
            if (/(num_capteur|num_mesure|id_mesure|val_mesure)\s*[=<>!]+\s*['"]\d/.test(l)) return 'Les nombres s\'écrivent sans guillemets en SQL.';
            if (/emplacement\s*=\s*(salon|cuisine|bureau|garage|chambre|cave|serre)\b/.test(l)) return 'Entoure les textes de guillemets simples, ex. `\'Salon\'`.';
            if ((l.startsWith('update') || l.startsWith('delete')) && !/\bwhere\b/.test(l)) return '⚠️ Sans clause `WHERE`, toute la table serait modifiée ou supprimée !';
            if (/\bjoin\b/.test(l) && !/\bon\b/.test(l)) return 'Une jointure `JOIN` nécessite une condition `ON` reliant les clés.';
            return 'Vérifie l\'orthographe exacte des colonnes, les opérateurs et les guillemets simples.';
        }

        function showFeedback(type, title, msg, sqlText, showResult = false) {
            const box = $('fbBox');
            box.replaceChildren();
            box.className = `fb ${type}`;
            const strong = document.createElement('strong');
            strong.style.color = type === 'ok' ? 'var(--ok)' : (type === 'ko' ? 'var(--ko)' : 'var(--sky)');
            strong.textContent = title;
            const p = document.createElement('p'); p.style.marginTop = '5px'; renderRichText(p, msg);
            box.append(strong, p);
            if (sqlText) { const pre = document.createElement('pre'); pre.className = 'sol-pre mono'; renderHighlightedSQL(pre, sqlText); box.appendChild(pre); }
            if (showResult && sqlText) renderExpectedResult(box, sqlText);
            box.classList.remove('hidden');
        }

        function sameSelectResult(userSql, expectedSql) {
            // N'accepte une équivalence que si les deux requêtes sont prises en charge
            // par le moteur local et produisent les mêmes colonnes et les mêmes lignes.
            if (!/^\s*SELECT\b/i.test(userSql) || !/^\s*SELECT\b/i.test(expectedSql)) return false;
            const actual = evalSelect(userSql);
            const expected = evalSelect(expectedSql);
            if (!actual || !expected || actual.kind !== expected.kind) return false;
            if (JSON.stringify(actual.cols || []) !== JSON.stringify(expected.cols || [])) return false;
            if (actual.kind === 'scalar') return actual.value === expected.value;
            const canonical = rows => rows.map(row => JSON.stringify((actual.cols || []).map(col => row[col] ?? null)));
            const actualRows = canonical(actual.rows || []);
            const expectedRows = (expected.rows || []).map(row => JSON.stringify((expected.cols || []).map(col => row[col] ?? null)));
            // Sans ORDER BY, SQL ne garantit pas l'ordre des lignes.
            if (!/\bORDER\s+BY\b/i.test(userSql) && !/\bORDER\s+BY\b/i.test(expectedSql)) {
                actualRows.sort(); expectedRows.sort();
            }
            return JSON.stringify(actualRows) === JSON.stringify(expectedRows);
        }

        function validate() {
            const raw = $('editor').value;
            if (!raw.trim()) return showFeedback('ko', 'Éditeur vide', 'Saisis une requête SQL avant de valider.');
            const expectedQueries = [cur.solution, ...(cur.alts || [])].filter(Boolean);
            const exactMatch = expectedQueries.some(query => normSQL(query) === normSQL(raw));
            const equivalentMatch = !exactMatch && expectedQueries.some(query => sameSelectResult(raw, query));
            if (exactMatch || equivalentMatch) {
                const bonus = uiPrefs.examMode && examLeft > 0 ? 10 : 0;
                if (!solved) { solved = true; clearInterval(examTimer); stats.ok++; stats.tot++; stats.streak++; stats.xp += (15 + bonus); saveStats(); }
                $('statusLbl').textContent = '✓ Validée'; $('statusLbl').style.color = 'var(--ok)';
                showFeedback('ok', `${equivalentMatch ? '✓ Résultat équivalent' : '✓ Requête exacte'} (+${15 + bonus} XP)`, equivalentMatch ? 'Ta requête produit le même résultat que la solution sur les données de référence. Les variantes non prises en charge par le moteur local restent à écrire selon la syntaxe attendue.' : 'Bien joué, la syntaxe et la logique sont conformes.', raw.trim(), true);
            } else {
                stats.tot++; stats.streak = 0; saveStats();
                $('statusLbl').textContent = '✗ Incorrecte'; $('statusLbl').style.color = 'var(--ko)';
                showFeedback('ko', '❌ Pas tout à fait...', diagnose(raw));
            }
        }

        /* =====================================================================
           6. ATELIER CRÉATION & MODIFICATION (CREATE, PK, FK, ALTER, UPDATE)
           ===================================================================== */
        const DDL_EXERCISES = [
            {
                cat: 'CREATE', diff: 'Intermédiaire',
                prompt: 'Crée la table `alerte_capteur` avec `id_alerte INT` en clé primaire (`PRIMARY KEY`), `num_Capteur INT` en clé étrangère référençant `capteurs(num_Capteur)`, `seuil_max FLOAT NOT NULL` et `active BOOLEAN`.',
                hint: 'Syntaxe : `CREATE TABLE alerte_capteur (id_alerte INT PRIMARY KEY, num_Capteur INT, seuil_max FLOAT NOT NULL, active BOOLEAN, FOREIGN KEY (num_Capteur) REFERENCES capteurs(num_Capteur));`',
                solution: 'CREATE TABLE alerte_capteur (\n  id_alerte INT PRIMARY KEY,\n  num_Capteur INT,\n  seuil_max FLOAT NOT NULL,\n  active BOOLEAN,\n  FOREIGN KEY (num_Capteur) REFERENCES capteurs(num_Capteur)\n);',
                beforeDesc: 'La table `alerte_capteur` n\'existe pas encore dans la base IoT.',
                beforeCols: [['—', 'Aucune colonne définie', '—']],
                check(raw) {
                    return parseCreateTable(raw, 'alerte_capteur', ['id_alerte', 'num_capteur', 'seuil_max', 'active'], ['id_alerte'], [{ col: 'num_capteur', refTable: 'capteurs', refCol: 'num_capteur' }]);
                }
            },
            {
                cat: 'CREATE', diff: 'Intermédiaire',
                prompt: 'Crée la table d\'association `maintenance` avec une clé primaire composée `(num_Capteur, date_interv)` où `num_Capteur INT` référence `capteurs(num_Capteur)`, `date_interv DATE` et `technicien VARCHAR(60) NOT NULL`.',
                hint: 'Définis la clé composée avec `PRIMARY KEY (num_Capteur, date_interv)` et la référence avec `FOREIGN KEY (num_Capteur) REFERENCES capteurs(num_Capteur)`.',
                solution: 'CREATE TABLE maintenance (\n  num_Capteur INT,\n  date_interv DATE,\n  technicien VARCHAR(60) NOT NULL,\n  PRIMARY KEY (num_Capteur, date_interv),\n  FOREIGN KEY (num_Capteur) REFERENCES capteurs(num_Capteur)\n);',
                beforeDesc: 'Nouvelle table `maintenance` à créer avec clé primaire composée et clé étrangère.',
                beforeCols: [['—', 'Aucune colonne définie', '—']],
                check(raw) {
                    return parseCreateTable(raw, 'maintenance', ['num_capteur', 'date_interv', 'technicien'], ['num_capteur', 'date_interv'], [{ col: 'num_capteur', refTable: 'capteurs', refCol: 'num_capteur' }]);
                }
            },
            {
                cat: 'ALTER', diff: 'Débutant',
                prompt: 'Modifie la structure de la table `capteurs` pour ajouter une nouvelle colonne `date_install DATE` à l\'aide de `ALTER TABLE`.',
                hint: 'Utilise `ALTER TABLE capteurs ADD COLUMN date_install DATE;` (ou `ADD date_install DATE;`).',
                solution: 'ALTER TABLE capteurs ADD COLUMN date_install DATE;',
                beforeDesc: 'Structure actuelle de la table `capteurs` (3 colonnes) :',
                beforeCols: [['num_Capteur', 'INT', 'PRIMARY KEY'], ['nom_Capteur', 'VARCHAR(50)', '—'], ['emplacement', 'VARCHAR(50)', '—']],
                check(raw) {
                    const m = raw.trim().replace(/;+\s*$/, '').match(/^ALTER\s+TABLE\s+capteurs\s+ADD(?:\s+COLUMN)?\s+date_install\s+DATE$/i);
                    if (!m) return { ok: false, msg: 'Syntaxe attendue : `ALTER TABLE capteurs ADD COLUMN date_install DATE;`.' };
                    return { ok: true, afterCols: [['num_Capteur', 'INT', 'PRIMARY KEY'], ['nom_Capteur', 'VARCHAR(50)', '—'], ['emplacement', 'VARCHAR(50)', '—'], ['date_install', 'DATE', 'NOUVELLE COLONNE']] };
                }
            },
            {
                cat: 'ALTER', diff: 'Intermédiaire',
                prompt: 'Modifie la table `mesure` pour ajouter une colonne `statut_valid VARCHAR(20) NOT NULL`, puis vérifie le schéma résultant.',
                hint: 'Écris `ALTER TABLE mesure ADD COLUMN statut_valid VARCHAR(20) NOT NULL;`.',
                solution: 'ALTER TABLE mesure ADD COLUMN statut_valid VARCHAR(20) NOT NULL;',
                beforeDesc: 'Structure actuelle de la table `mesure` (5 colonnes) :',
                beforeCols: [['id_mesure', 'INT', 'PRIMARY KEY'], ['num_Capteur', 'INT', 'FOREIGN KEY'], ['num_Mesure', 'INT', 'FOREIGN KEY'], ['date_Mesure', 'DATETIME', '—'], ['val_Mesure', 'FLOAT', '—']],
                check(raw) {
                    const m = raw.trim().replace(/;+\s*$/, '').match(/^ALTER\s+TABLE\s+mesure\s+ADD(?:\s+COLUMN)?\s+statut_valid\s+VARCHAR\s*\(\s*20\s*\)\s+NOT\s+NULL$/i);
                    if (!m) return { ok: false, msg: 'Attendu : `ALTER TABLE mesure ADD COLUMN statut_valid VARCHAR(20) NOT NULL;`.' };
                    return { ok: true, afterCols: [['id_mesure', 'INT', 'PRIMARY KEY'], ['num_Capteur', 'INT', 'FOREIGN KEY'], ['num_Mesure', 'INT', 'FOREIGN KEY'], ['date_Mesure', 'DATETIME', '—'], ['val_Mesure', 'FLOAT', '—'], ['statut_valid', 'VARCHAR(20)', 'NOT NULL · AJOUTÉE']] };
                }
            },
            {
                cat: 'ALTER', diff: 'Intermédiaire',
                prompt: 'Dans `capteurs`, agrandis le type de la colonne `emplacement` en `VARCHAR(120) NOT NULL` via `ALTER TABLE ... MODIFY`.',
                hint: 'En MySQL : `ALTER TABLE capteurs MODIFY COLUMN emplacement VARCHAR(120) NOT NULL;`.',
                solution: 'ALTER TABLE capteurs MODIFY COLUMN emplacement VARCHAR(120) NOT NULL;',
                beforeDesc: 'Structure actuelle de `capteurs` (`emplacement` est en `VARCHAR(50)`) :',
                beforeCols: [['num_Capteur', 'INT', 'PRIMARY KEY'], ['nom_Capteur', 'VARCHAR(50)', '—'], ['emplacement', 'VARCHAR(50)', '—']],
                check(raw) {
                    const m = raw.trim().replace(/;+\s*$/, '').match(/^ALTER\s+TABLE\s+capteurs\s+MODIFY(?:\s+COLUMN)?\s+emplacement\s+VARCHAR\s*\(\s*120\s*\)\s+NOT\s+NULL$/i);
                    if (!m) return { ok: false, msg: 'Attendu : `ALTER TABLE capteurs MODIFY COLUMN emplacement VARCHAR(120) NOT NULL;`.' };
                    return { ok: true, afterCols: [['num_Capteur', 'INT', 'PRIMARY KEY'], ['nom_Capteur', 'VARCHAR(50)', '—'], ['emplacement', 'VARCHAR(120)', 'NOT NULL · MODIFIÉE']] };
                }
            },
            {
                cat: 'ALTER', diff: 'Intermédiaire',
                prompt: 'Dans `capteurs`, ajoute une contrainte de clé étrangère sur une colonne existante `id_zone INT` référençant `zones(id_zone)` via `ALTER TABLE ... ADD FOREIGN KEY`.',
                hint: 'Utilise `ALTER TABLE capteurs ADD FOREIGN KEY (id_zone) REFERENCES zones(id_zone);`.',
                solution: 'ALTER TABLE capteurs ADD FOREIGN KEY (id_zone) REFERENCES zones(id_zone);',
                beforeDesc: 'La colonne `id_zone` existe dans `capteurs` mais n\'est pas encore liée :',
                beforeCols: [['num_Capteur', 'INT', 'PRIMARY KEY'], ['nom_Capteur', 'VARCHAR(50)', '—'], ['id_zone', 'INT', 'Sans contrainte']],
                check(raw) {
                    const m = raw.trim().replace(/;+\s*$/, '').match(/^ALTER\s+TABLE\s+capteurs\s+ADD(?:\s+CONSTRAINT\s+\w+)?\s+FOREIGN\s+KEY\s*\(\s*id_zone\s*\)\s*REFERENCES\s+zones\s*\(\s*id_zone\s*\)$/i);
                    if (!m) return { ok: false, msg: 'Syntaxe : `ALTER TABLE capteurs ADD FOREIGN KEY (id_zone) REFERENCES zones(id_zone);`.' };
                    return { ok: true, afterCols: [['num_Capteur', 'INT', 'PRIMARY KEY'], ['nom_Capteur', 'VARCHAR(50)', '—'], ['id_zone', 'INT', 'FOREIGN KEY → zones(id_zone)']] };
                }
            },
            {
                cat: 'UPDATE', diff: 'Débutant',
                prompt: 'Mets à jour la table `capteurs` pour déplacer tous les capteurs situés dans `\'Garage\'` vers `\'Atelier\'` à l\'aide de `UPDATE ... SET ... WHERE`.',
                hint: 'Syntaxe : `UPDATE capteurs SET emplacement = \'Atelier\' WHERE emplacement = \'Garage\';`',
                solution: 'UPDATE capteurs SET emplacement = \'Atelier\' WHERE emplacement = \'Garage\';',
                beforeDesc: 'Contenu actuel de la table `capteurs` :',
                beforeCols: [['num_Capteur', 'INT', 'PRIMARY KEY'], ['nom_Capteur', 'VARCHAR(50)', '—'], ['emplacement', 'VARCHAR(50)', '—']],
                sampleTable: 'capteurs',
                check(raw) {
                    const ok = normSQL(raw) === normSQL('UPDATE capteurs SET emplacement = \'Atelier\' WHERE emplacement = \'Garage\'');
                    if (!ok) return { ok: false, msg: 'Vérifie `UPDATE capteurs SET emplacement = \'Atelier\' WHERE emplacement = \'Garage\';`.' };
                    return { ok: true, sqlForSim: raw.trim() };
                }
            },
            {
                cat: 'UPDATE', diff: 'Intermédiaire',
                prompt: 'Dans `mesure`, passe `val_Mesure` à `20.0` pour toutes les mesures du capteur `num_Capteur = 2` dont la grandeur est `num_Mesure = 1`.',
                hint: 'Combine deux conditions dans le `WHERE` avec `AND` : `WHERE num_Capteur = 2 AND num_Mesure = 1`.',
                solution: 'UPDATE mesure SET val_Mesure = 20.0 WHERE num_Capteur = 2 AND num_Mesure = 1;',
                beforeDesc: 'Contenu actuel de la table `mesure` :',
                beforeCols: [['id_mesure', 'INT', 'PRIMARY KEY'], ['num_Capteur', 'INT', 'FK'], ['num_Mesure', 'INT', 'FK'], ['val_Mesure', 'FLOAT', '—']],
                sampleTable: 'mesure',
                check(raw) {
                    const n = normSQL(raw);
                    const ok = n === normSQL('UPDATE mesure SET val_Mesure = 20.0 WHERE num_Capteur = 2 AND num_Mesure = 1') || n === normSQL('UPDATE mesure SET val_Mesure = 20 WHERE num_Mesure = 1 AND num_Capteur = 2') || n === normSQL('UPDATE mesure SET val_Mesure = 20 WHERE num_Capteur = 2 AND num_Mesure = 1') || n === normSQL('UPDATE mesure SET val_Mesure = 20.0 WHERE num_Mesure = 1 AND num_Capteur = 2');
                    if (!ok) return { ok: false, msg: 'Utilise `UPDATE mesure SET val_Mesure = 20.0 WHERE num_Capteur = 2 AND num_Mesure = 1;`.' };
                    return { ok: true, sqlForSim: raw.trim() };
                }
            }
        ];

        function parseCreateTable(raw, expectedTbl, reqCols, reqPk, reqFks) {
            const clean = raw.trim().replace(/\s+/g, ' ');
            const m = clean.match(/^CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([a-zA-Z0-9_]+)\s*\((.+)\)\s*;?$/i);
            if (!m) return { ok: false, msg: 'Syntaxe attendue : `CREATE TABLE nom_table (colonnes, contraintes);`.' };
            if (m[1].toLowerCase() !== expectedTbl) return { ok: false, msg: `Nom de table attendu : \`${expectedTbl}\` (reçu \`${m[1]}\`).` };
            const defs = []; let depth = 0, buf = '';
            for (const ch of m[2]) { if (ch === '(') depth++; else if (ch === ')') depth--; if (ch === ',' && depth === 0) { defs.push(buf.trim()); buf = ''; } else buf += ch; }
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
                    else if (idx === 2 && (v.includes('AJOUTÉE') || v.includes('MODIFIÉE') || v.includes('NOUVELLE'))) td.style.color = 'var(--ok)';
                });
            });
            target.appendChild(tbl);
        }

        function loadDdlExercise(next = false) {
            const cat = $('ddlCatSel').value;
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
            $('ddlCatPill').textContent = ex.cat === 'CREATE' ? 'CREATE TABLE' : (ex.cat === 'ALTER' ? 'ALTER TABLE' : 'UPDATE');
            $('ddlDiffPill').textContent = ex.diff;
            renderRichText($('ddlPrompt'), ex.prompt);
            $('ddlStatusLbl').textContent = 'À exécuter'; $('ddlStatusLbl').style.color = 'var(--tx2)';
            $('ddlHintBox').classList.add('hidden');
            $('ddlFbBox').classList.add('hidden');
            $('ddlEditor').value = '';
            $('ddlStateTag').textContent = 'Avant modification'; $('ddlStateTag').className = 'pill';
            renderRichText($('ddlTableDesc'), ex.beforeDesc);
            renderColsTable($('ddlLiveTableWrap'), ex.beforeCols);

            if (ex.sampleTable && DB_ROWS[ex.sampleTable]) {
                $('ddlSampleWrap').classList.remove('hidden');
                $('ddlSampleWrap').replaceChildren();
                const tbl = document.createElement('table');
                const rows = DB_ROWS[ex.sampleTable], keys = Object.keys(rows[0]);
                const hr = tbl.createTHead().insertRow();
                keys.forEach(k => { const th = document.createElement('th'); th.textContent = k; hr.appendChild(th); });
                const tb = tbl.createTBody();
                rows.forEach(r => { const tr = tb.insertRow(); keys.forEach(k => { const td = tr.insertCell(); td.textContent = String(r[k]); }); });
                $('ddlSampleWrap').appendChild(tbl);
            } else {
                $('ddlSampleWrap').classList.add('hidden');
            }
        }

        function validateDdlExercise() {
            const ex = DDL_EXERCISES[ddlIdx], raw = $('ddlEditor').value;
            const box = $('ddlFbBox');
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
                $('ddlStatusLbl').textContent = '✗ Erreur'; $('ddlStatusLbl').style.color = 'var(--ko)';
                box.className = 'fb ko';
                const s = document.createElement('strong'); s.style.color = 'var(--ko)'; s.textContent = '❌ Structure ou syntaxe incorrecte';
                const p = document.createElement('p'); p.style.marginTop = '5px'; renderRichText(p, res.msg);
                box.append(s, p); box.classList.remove('hidden'); return;
            }
            if (!ddlSolved) { ddlSolved = true; stats.ok++; stats.tot++; stats.streak++; stats.ddlDone++; stats.xp += 25; saveStats(); }
            $('ddlStatusLbl').textContent = '✓ Exécutée'; $('ddlStatusLbl').style.color = 'var(--ok)';
            box.className = 'fb ok';
            const s = document.createElement('strong'); s.style.color = 'var(--ok)'; s.textContent = '✅ Opération exécutée avec succès ! (+25 XP)';
            const p = document.createElement('p'); p.style.marginTop = '5px'; p.textContent = 'Le schéma ou les données de la table ont été mis à jour à droite.';
            const pre = document.createElement('pre'); pre.className = 'sol-pre mono'; renderHighlightedSQL(pre, raw.trim());
            box.append(s, p, pre);
            if (res.afterCols) {
                $('ddlStateTag').textContent = '✓ Après exécution'; $('ddlStateTag').className = 'pill ai';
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
        const svgEl = (tag, attrs = {}) => { const el = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v)); return el; };

        function renderMCDSVG(sc) {
            const box = $('mcdSvgBox'); box.replaceChildren();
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
            const box = $('mFbBox'); box.replaceChildren(); box.className = `fb ${type}`;
            const strong = document.createElement('strong'); strong.style.color = type === 'ok' ? 'var(--ok)' : (type === 'ko' ? 'var(--ko)' : 'var(--sky)'); strong.textContent = title;
            const p = document.createElement('p'); p.style.marginTop = '5px'; renderRichText(p, msg);
            box.append(strong, p);
            if (sqlText) { const pre = document.createElement('pre'); pre.className = 'sol-pre mono'; renderHighlightedSQL(pre, sqlText); box.appendChild(pre); }
            if (schemaCols) { const wrap = document.createElement('div'); wrap.className = 'tbl-wrap'; wrap.style.marginTop = '10px'; renderColsTable(wrap, schemaCols); box.appendChild(wrap); }
            box.classList.remove('hidden');
        }

        function renderModelStep() {
            const sc = SCENARIOS[mState.idx];
            $('mThemeTag').textContent = sc.title;
            renderRichText($('mBrief'), sc.brief);
            renderMCDSVG(sc);
            ['st1', 'st2', 'st3'].forEach((id, i) => { $(id).className = 'step-pill' + (mState.step === i + 1 ? ' active' : (mState.step > i + 1 ? ' done' : '')); });
            const box = $('mStepContainer'); box.replaceChildren();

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
                const back = document.createElement('button'); back.type = 'button'; back.className = 'btn'; back.textContent = '← Retour MCD'; back.onclick = () => { mState.step = 1; $('mFbBox').classList.add('hidden'); renderModelStep(); };
                const next = document.createElement('button'); next.type = 'button'; next.className = 'btn btn-primary'; next.textContent = 'Passer à CREATE TABLE →'; next.onclick = () => { mState.step = 3; $('mFbBox').classList.add('hidden'); renderModelStep(); };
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
                bBack.onclick = () => { mState.step = 2; $('mFbBox').classList.add('hidden'); renderModelStep(); };
                row.append(bCheck, bSol, bBack); box.append(task, ddlEd, row);
            }
        }

        function loadScenario(index) {
            mState = { idx: index % SCENARIOS.length, step: 1, answers: {}, mcdValidated: false, ddlDone: false };
            $('scenarioSel').value = String(mState.idx);
            $('mFbBox').classList.add('hidden');
            renderModelStep();
        }

        /* =====================================================================
           8. SIMULATEUR WAMPSERVER / PHPMYADMIN (BASES VIRTUELLES EN MÉMOIRE)
           ===================================================================== */
        const WAMP_STORAGE = 'sql_rev_wamp_dbs';
        const cloneIoTDb = () => ({
            capteurs: {
                cols: [
                    { name: 'num_Capteur', type: 'INT', len: '', pk: true, ai: true, fk: '' },
                    { name: 'nom_Capteur', type: 'VARCHAR', len: '50', pk: false, ai: false, fk: '' },
                    { name: 'emplacement', type: 'VARCHAR', len: '50', pk: false, ai: false, fk: '' }
                ],
                rows: DB_ROWS.capteurs.map(r => ({ ...r }))
            },
            mesure: {
                cols: [
                    { name: 'id_mesure', type: 'INT', len: '', pk: true, ai: true, fk: '' },
                    { name: 'num_Capteur', type: 'INT', len: '', pk: false, ai: false, fk: 'capteurs.num_Capteur' },
                    { name: 'num_Mesure', type: 'INT', len: '', pk: false, ai: false, fk: 'mesurandes.num_Mesure' },
                    { name: 'date_Mesure', type: 'DATETIME', len: '', pk: false, ai: false, fk: '' },
                    { name: 'val_Mesure', type: 'FLOAT', len: '', pk: false, ai: false, fk: '' }
                ],
                rows: DB_ROWS.mesure.map(r => ({ ...r }))
            },
            mesurandes: {
                cols: [
                    { name: 'num_Mesure', type: 'INT', len: '', pk: true, ai: true, fk: '' },
                    { name: 'lib_Mesure', type: 'VARCHAR', len: '50', pk: false, ai: false, fk: '' },
                    { name: 'unite_Mesurandes', type: 'VARCHAR', len: '15', pk: false, ai: false, fk: '' }
                ],
                rows: DB_ROWS.mesurandes.map(r => ({ ...r }))
            }
        });

        let wampState = {
            dbs: { iot_capteurs: cloneIoTDb() },
            activeDb: 'iot_capteurs',
            activeTbl: 'capteurs',
            pmaTab: 'overview',
            builderCols: [
                { name: 'id', type: 'INT', len: '', pk: true, ai: true, fk: '' },
                { name: 'libelle', type: 'VARCHAR', len: '60', pk: false, ai: false, fk: '' }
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
            try { localStorage.setItem(WAMP_STORAGE, JSON.stringify({ dbs: wampState.dbs, activeDb: wampState.activeDb, activeTbl: wampState.activeTbl })); } catch (_) {}
        }

        function showPmaFeedback(type, title, msg, sqlText = '') {
            const box = $('pmaFeedback');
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

        function renderWampTree() {
            const tree = $('pmaTree');
            tree.replaceChildren();
            const dbNames = Object.keys(wampState.dbs);
            $('wampDbCount').textContent = String(dbNames.length);
            $('sbWampDbLbl').textContent = wampState.activeDb;
            $('pmaActiveDbPill').textContent = `BDD: ${wampState.activeDb}`;
            $('dropDbBtn').classList.toggle('hidden', wampState.activeDb === 'iot_capteurs');

            if (wampState.activeTbl && wampState.dbs[wampState.activeDb]?.[wampState.activeTbl]) {
                $('pmaActiveTblPill').textContent = `Table: ${wampState.activeTbl}`;
                $('pmaActiveTblPill').classList.remove('hidden');
            } else {
                $('pmaActiveTblPill').classList.add('hidden');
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
                    $('pmaFeedback').classList.add('hidden');
                    saveWampState();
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
                            $('pmaFeedback').classList.add('hidden');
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
                renderWampAll();
                return showPmaFeedback('ok', '✅ Base de données créée (+15 XP)', `Base \`${name}\` créée et sélectionnée dans WampServer.`, `CREATE DATABASE ${name};`);
            }

            m = clean.match(/^DROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?([a-zA-Z0-9_]+)$/i);
            if (m) {
                const t = Object.keys(dbObj).find(k => k.toLowerCase() === m[1].toLowerCase());
                if (!t) return showPmaFeedback('ko', 'Table introuvable', `La table \`${m[1]}\` n'existe pas dans \`${wampState.activeDb}\`.`);
                delete dbObj[t];
                wampState.activeTbl = Object.keys(dbObj)[0] || '';
                saveWampState();
                renderWampAll();
                return showPmaFeedback('ok', '🗑️ Table supprimée', `La table \`${t}\` a été supprimée de \`${wampState.activeDb}\`.`, clean + ';');
            }

            m = clean.match(/^CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([a-zA-Z0-9_]+)\s*\((.+)\)$/is);
            if (m) {
                const tName = sanitizeIdent(m[1]);
                if (!tName) return showPmaFeedback('ko', 'Nom de table invalide', 'Nom de table non valide.');
                if (dbObj[tName]) return showPmaFeedback('ko', 'Table existante', `La table \`${tName}\` existe déjà dans \`${wampState.activeDb}\`.`);
                const defs = []; let depth = 0, buf = '';
                for (const ch of m[2]) { if (ch === '(') depth++; else if (ch === ')') depth--; if (ch === ',' && depth === 0) { defs.push(buf.trim()); buf = ''; } else buf += ch; }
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
                renderWampAll();
                return showPmaFeedback('ok', '✅ Table créée dans WampServer (+20 XP)', `Table \`${tName}\` (${cols.length} colonnes) créée dans \`${wampState.activeDb}\`.`, clean + ';');
            }

            m = clean.match(/^ALTER\s+TABLE\s+([a-zA-Z0-9_]+)\s+ADD(?:\s+COLUMN)?\s+([a-zA-Z0-9_]+)\s+([a-zA-Z]+)(?:\s*\(([^)]+)\))?/i);
            if (m) {
                const t = Object.keys(dbObj).find(k => k.toLowerCase() === m[1].toLowerCase());
                if (!t) return showPmaFeedback('ko', 'Table introuvable', `Table \`${m[1]}\` absente.`);
                const cName = sanitizeIdent(m[2]);
                dbObj[t].cols.push({ name: cName, type: m[3].toUpperCase(), len: m[4] || '', pk: false, ai: false, fk: '' });
                dbObj[t].rows.forEach(r => { r[cName] = null; });
                saveWampState(); renderWampAll();
                return showPmaFeedback('ok', '✅ Colonne ajoutée', `Colonne \`${cName}\` ajoutée à \`${t}\`.`, clean + ';');
            }

            m = clean.match(/^INSERT\s+INTO\s+([a-zA-Z0-9_]+)\s*\(([^)]+)\)\s*VALUES\s*\(([^)]+)\)$/i);
            if (m) {
                const t = Object.keys(dbObj).find(k => k.toLowerCase() === m[1].toLowerCase());
                if (!t) return showPmaFeedback('ko', 'Table introuvable', `Table \`${m[1]}\` absente.`);
                const cols = m[2].split(',').map(s => s.trim()), vals = m[3].split(',').map(parseLit);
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
                dbObj[t].rows.push(rowObj);
                wampState.activeTbl = t;
                saveWampState(); renderWampAll();
                return showPmaFeedback('ok', '✅ 1 ligne insérée', `Enregistrement ajouté dans \`${t}\`.`, clean + ';');
            }

            m = clean.match(/^UPDATE\s+([a-zA-Z0-9_]+)\s+SET\s+(.+?)(?:\s+WHERE\s+(.+))?$/i);
            if (m) {
                const t = Object.keys(dbObj).find(k => k.toLowerCase() === m[1].toLowerCase());
                if (!t) return showPmaFeedback('ko', 'Table introuvable', `Table \`${m[1]}\` absente.`);
                const sets = m[2].split(',').map(p => { const [k, v] = p.split('='); return [k.trim(), parseLit(v)]; });
                let n = 0;
                dbObj[t].rows.forEach(r => {
                    if (!m[3] || matchWhere(r, m[3])) {
                        sets.forEach(([k, v]) => {
                            const rc = dbObj[t].cols.find(c => c.name.toLowerCase() === k.toLowerCase());
                            if (rc) r[rc.name] = v;
                        });
                        n++;
                    }
                });
                saveWampState(); renderWampAll();
                return showPmaFeedback('ok', `✅ ${n} ligne(s) modifiée(s)`, `Table \`${t}\` mise à jour.`, clean + ';');
            }

            m = clean.match(/^DELETE\s+FROM\s+([a-zA-Z0-9_]+)(?:\s+WHERE\s+(.+))?$/i);
            if (m) {
                const t = Object.keys(dbObj).find(k => k.toLowerCase() === m[1].toLowerCase());
                if (!t) return showPmaFeedback('ko', 'Table introuvable', `Table \`${m[1]}\` absente.`);
                const before = dbObj[t].rows.length;
                dbObj[t].rows = m[2] ? dbObj[t].rows.filter(r => !matchWhere(r, m[2])) : [];
                saveWampState(); renderWampAll();
                return showPmaFeedback('ok', `✅ ${before - dbObj[t].rows.length} ligne(s) supprimée(s)`, `Table \`${t}\` actualisée.`, clean + ';');
            }

            if (/^SELECT\b/i.test(clean)) {
                const backup = { ...DB_ROWS };
                for (const [k, v] of Object.entries(dbObj)) DB_ROWS[k.toLowerCase()] = v.rows;
                const box = $('pmaFeedback');
                box.replaceChildren(); box.className = 'fb ok';
                const st = document.createElement('strong'); st.style.color = 'var(--ok)'; st.textContent = '✅ Requête SELECT exécutée sur ' + wampState.activeDb;
                box.appendChild(st);
                renderExpectedResult(box, clean);
                box.classList.remove('hidden');
                Object.keys(DB_ROWS).forEach(k => delete DB_ROWS[k]);
                Object.assign(DB_ROWS, backup);
                return;
            }

            showPmaFeedback('ko', 'Instruction non reconnue', 'Commandes supportées : `CREATE DATABASE`, `CREATE TABLE`, `ALTER TABLE ... ADD`, `DROP TABLE`, `INSERT INTO`, `UPDATE`, `DELETE FROM`, `SELECT`.');
        }

        function renderPmaPanel() {
            const panel = $('pmaPanel');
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
                        bBrowse.onclick = () => { wampState.activeTbl = tName; wampState.pmaTab = 'browse'; renderWampAll(); };
                        const bStruct = document.createElement('button'); bStruct.type = 'button'; bStruct.className = 'btn'; bStruct.style.cssText = 'padding:3px 7px;font-size:.72rem;margin-right:4px;'; bStruct.textContent = 'Structure';
                        bStruct.onclick = () => { wampState.activeTbl = tName; wampState.pmaTab = 'structure'; renderWampAll(); };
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
                title.textContent = `➕ Créer une nouvelle table dans « ${wampState.activeDb} »`;

                const topRow = document.createElement('div'); topRow.className = 'row'; topRow.style.marginBottom = '10px';
                const nameIn = document.createElement('input'); nameIn.type = 'text'; nameIn.className = 'wamp-in'; nameIn.style.maxWidth = '240px'; nameIn.placeholder = 'Nom de la table (ex: utilisateurs)';
                const addColBtn = document.createElement('button'); addColBtn.type = 'button'; addColBtn.className = 'btn'; addColBtn.textContent = '+ Ajouter une colonne';
                addColBtn.onclick = () => { wampState.builderCols.push({ name: '', type: 'VARCHAR', len: '50', pk: false, ai: false, fk: '' }); renderPmaPanel(); };
                topRow.append(nameIn, addColBtn);
                box.append(title, topRow);

                const fkTargets = getAllFkTargets(dbObj);
                wampState.builderCols.forEach((col, idx) => {
                    const r = document.createElement('div'); r.className = 'col-builder-row';
                    const cName = document.createElement('input'); cName.type = 'text'; cName.className = 'wamp-in'; cName.placeholder = 'Nom colonne'; cName.value = col.name;
                    cName.oninput = () => { col.name = cName.value; };

                    const cType = document.createElement('select'); cType.className = 'wamp-in';
                    ['INT', 'VARCHAR', 'FLOAT', 'DATE', 'DATETIME', 'BOOLEAN'].forEach(tp => {
                        const o = document.createElement('option'); o.value = tp; o.textContent = tp; if (col.type === tp) o.selected = true; cType.appendChild(o);
                    });
                    cType.onchange = () => { col.type = cType.value; };

                    const cLen = document.createElement('input'); cLen.type = 'text'; cLen.className = 'wamp-in'; cLen.placeholder = 'Taille'; cLen.value = col.len;
                    cLen.oninput = () => { col.len = cLen.value; };

                    const pkLbl = document.createElement('label'); pkLbl.style.cssText = 'font-size:.73rem;display:flex;align-items:center;gap:3px;color:var(--warn);font-weight:700;';
                    const pkChk = document.createElement('input'); pkChk.type = 'checkbox'; pkChk.checked = col.pk; pkChk.onchange = () => { col.pk = pkChk.checked; };
                    pkLbl.append(pkChk, document.createTextNode('PK'));

                    const aiLbl = document.createElement('label'); aiLbl.style.cssText = 'font-size:.73rem;display:flex;align-items:center;gap:3px;color:var(--tx2);';
                    const aiChk = document.createElement('input'); aiChk.type = 'checkbox'; aiChk.checked = col.ai; aiChk.onchange = () => { col.ai = aiChk.checked; };
                    aiLbl.append(aiChk, document.createTextNode('A_I'));

                    const fkSel = document.createElement('select'); fkSel.className = 'wamp-in'; fkSel.title = 'Clé étrangère (REFERENCES)';
                    fkTargets.forEach(tgt => {
                        const o = document.createElement('option'); o.value = tgt; o.textContent = tgt ? `FK → ${tgt}` : 'Aucune FK'; if (col.fk === tgt) o.selected = true; fkSel.appendChild(o);
                    });
                    fkSel.onchange = () => { col.fk = fkSel.value; };

                    const delB = document.createElement('button'); delB.type = 'button'; delB.className = 'btn'; delB.style.cssText = 'padding:4px 7px;color:var(--ko);'; delB.textContent = '✕';
                    delB.onclick = () => { if (wampState.builderCols.length > 1) { wampState.builderCols.splice(idx, 1); renderPmaPanel(); } };

                    r.append(cName, cType, cLen, pkLbl, aiLbl, fkSel, delB);
                    box.appendChild(r);
                });

                const execCreateBtn = document.createElement('button'); execCreateBtn.type = 'button'; execCreateBtn.className = 'btn btn-ok'; execCreateBtn.style.marginTop = '8px';
                execCreateBtn.textContent = '⚡ Générer & Exécuter CREATE TABLE';
                execCreateBtn.onclick = () => {
                    const tName = sanitizeIdent(nameIn.value);
                    if (!tName) return showPmaFeedback('ko', 'Nom requis', 'Saisis un nom valide pour la nouvelle table.');
                    const validCols = wampState.builderCols.filter(c => sanitizeIdent(c.name));
                    if (!validCols.length) return showPmaFeedback('ko', 'Colonnes manquantes', 'Renseigne au moins un nom de colonne.');
                    const lines = validCols.map(c => {
                        const cn = sanitizeIdent(c.name);
                        const tp = c.len && ['VARCHAR', 'INT'].includes(c.type) ? `${c.type}(${sanitizeIdent(c.len)})` : c.type;
                        return `  ${cn} ${tp}${c.ai ? ' AUTO_INCREMENT' : ''}`;
                    });
                    const pks = validCols.filter(c => c.pk).map(c => sanitizeIdent(c.name));
                    if (pks.length) lines.push(`  PRIMARY KEY (${pks.join(', ')})`);
                    validCols.filter(c => c.fk && c.fk.includes('.')).forEach(c => {
                        const [rt, rc] = c.fk.split('.');
                        lines.push(`  FOREIGN KEY (${sanitizeIdent(c.name)}) REFERENCES ${rt}(${rc})`);
                    });
                    const sql = `CREATE TABLE ${tName} (\n${lines.join(',\n')}\n);`;
                    executeWampSql(sql);
                };
                box.appendChild(execCreateBtn);
                panel.appendChild(box);
                return;
            }

            if (wampState.pmaTab === 'sql') {
                const info = document.createElement('p'); info.style.cssText = 'font-size:.82rem;color:var(--tx2);margin-bottom:8px;';
                renderRichText(info, `Exécute directement des commandes SQL sur \`${wampState.activeDb}\` (\`CREATE TABLE\`, \`ALTER TABLE\`, \`INSERT INTO\`, \`SELECT\`, \`UPDATE\`, \`DELETE\`) :`);
                const ed = document.createElement('textarea'); ed.maxLength = 1000; ed.spellcheck = false;
                ed.placeholder = curTblObj ? `SELECT * FROM ${wampState.activeTbl};` : 'CREATE TABLE exemple (id INT PRIMARY KEY, nom VARCHAR(50));';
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
                    inp.placeholder = c.ai ? '(Auto-incrément)' : (c.type === 'DATETIME' ? '2026-12-09 16:30' : '');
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
                        else cVals.push(`'${rawV.replace(/'/g, "\\'")}'`);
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
            $('sidebarSectionTitle').textContent = sectionTitles[mode] || 'Parcours & Filtres';
            for (const k of Object.keys(views)) {
                const active = k === mode;
                $(views[k]).classList.toggle('hidden', !active);
                $(filters[k]).classList.toggle('hidden', !active);
                tabs[k].forEach(id => $(id).classList.toggle('active', active));
            }
            if (mode !== 'code') {
                document.querySelectorAll('#codeDomainsNav .domain-btn').forEach(b => b.classList.remove('active'));
            }
            if (mode === 'wamp') renderWampAll();
            startExamTimer();
        }

        function attachKwBar(barId, editorId, kws) {
            kws.forEach(k => {
                const b = document.createElement('button');
                b.type = 'button'; b.className = 'kw'; b.textContent = k;
                b.onclick = () => {
                    const ed = $(editorId), s = ed.selectionStart, e = ed.selectionEnd, v = ed.value;
                    const ins = `${s > 0 && !/[\s(]/.test(v[s - 1]) ? ' ' : ''}${k}${e === v.length || !/[\s);,]/.test(v[e]) ? ' ' : ''}`;
                    ed.value = v.slice(0, s) + ins + v.slice(e);
                    ed.setSelectionRange(s + ins.length, s + ins.length);
                    ed.focus();
                };
                $(barId).appendChild(b);
            });
        }

        attachKwBar('kwBar', 'editor', ['SELECT', '*', 'FROM', 'WHERE', 'AND', 'OR', 'ORDER BY', 'DESC', 'LIMIT', 'COUNT', 'AVG', 'INNER JOIN', 'ON', 'GROUP BY', 'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM']);
        attachKwBar('ddlKwBar', 'ddlEditor', ['CREATE TABLE', 'ALTER TABLE', 'ADD COLUMN', 'MODIFY COLUMN', 'PRIMARY KEY', 'FOREIGN KEY', 'REFERENCES', 'INT', 'VARCHAR(60)', 'DATE', 'FLOAT', 'NOT NULL', 'UPDATE', 'SET', 'WHERE']);

        SCENARIOS.forEach((s, i) => { const opt = document.createElement('option'); opt.value = String(i); opt.textContent = `${i + 1}. ${s.title}`; $('scenarioSel').appendChild(opt); });

        $('tabSqlBtn').onclick = $('miniSqlBtn').onclick = () => switchTab('sql');
        $('tabDdlBtn').onclick = $('miniDdlBtn').onclick = () => switchTab('ddl');
        $('tabModelBtn').onclick = $('miniModelBtn').onclick = () => switchTab('model');
        $('tabWampBtn').onclick = $('miniWampBtn').onclick = () => switchTab('wamp');
        $('miniCodeBtn').onclick = () => openCodeDomain(activeCodeDomain);
        $('tabCourseBtn').onclick = $('miniCourseBtn').onclick = () => switchTab('course');
        $('sbToggleBtn').onclick = () => { uiPrefs.sidebarCollapsed = !uiPrefs.sidebarCollapsed; applyUiPrefs(); };

        document.querySelectorAll('#codeDomainsNav .domain-btn').forEach(btn => {
            btn.onclick = () => openCodeDomain(btn.dataset.cdom);
        });
        $('codeDomQuickSel').onchange = (e) => openCodeDomain(e.target.value);
        $('codeDiffSel').onchange = regenerateCodeExercise;
        $('regenCodeBtn').onclick = regenerateCodeExercise;
        $('valCodeBtn').onclick = validateCodeExercise;
        $('solCodeBtn').onclick = () => showCodeFeedback('info', '📘 Solution de référence', curCodeEx.hint, curCodeEx.solution);
        $('codeHintBtn').onclick = () => { renderRichText($('codeHintBox'), `Indice : ${curCodeEx.hint}`); $('codeHintBox').classList.toggle('hidden'); };
        $('clearCodeBtn').onclick = () => { $('codeEditor').value = ''; $('codeEditor').focus(); };
        $('codeEditor').addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); validateCodeExercise(); } });
        $('openDomainCourseBtn').onclick = () => { switchTab('course'); renderCourses(currentCourseLevel, activeCodeDomain); };

        // Écouteurs WampServer / phpMyAdmin
        $('createDbBtn').onclick = () => {
            const name = sanitizeIdent($('newDbInput').value);
            if (!name) return showPmaFeedback('ko', 'Nom requis', 'Saisis un nom valide pour créer une base de données.');
            $('newDbInput').value = '';
            executeWampSql(`CREATE DATABASE ${name}`);
        };
        $('dropDbBtn').onclick = () => {
            const old = wampState.activeDb;
            if (old === 'iot_capteurs') return;
            delete wampState.dbs[old];
            wampState.activeDb = 'iot_capteurs';
            wampState.activeTbl = 'capteurs';
            saveWampState();
            renderWampAll();
            showPmaFeedback('info', '🗑️ Base supprimée', `La base virtuelle \`${old}\` a été supprimée.`);
        };
        document.querySelectorAll('.pma-tab').forEach(b => {
            b.onclick = () => { wampState.pmaTab = b.dataset.pmatab; $('pmaFeedback').classList.add('hidden'); renderPmaPanel(); };
        });
        $('wampRestartBtn').onclick = () => {
            ['wampMainLed', 'sbWampLed'].forEach(id => { $(id).className = 'wamp-led warn'; });
            setTimeout(() => {
                ['wampMainLed', 'sbWampLed'].forEach(id => { $(id).className = 'wamp-led'; });
                showPmaFeedback('ok', '🟢 Services WampServer redémarrés', 'Apache 2.4, MariaDB 10.11 et PHP 8.3 sont opérationnels.');
            }, 450);
        };
        $('wampSyncSqlBtn').onclick = () => {
            const dbObj = wampState.dbs[wampState.activeDb] || {};
            Object.keys(DB_ROWS).forEach(k => delete DB_ROWS[k]);
            for (const [tName, tDef] of Object.entries(dbObj)) DB_ROWS[tName.toLowerCase()] = tDef.rows.map(r => ({ ...r }));
            switchTab('sql');
            const firstTbl = Object.keys(dbObj)[0];
            if (firstTbl) $('editor').value = `SELECT * FROM ${firstTbl};`;
            showFeedback('info', `🔗 Base Wamp « ${wampState.activeDb} » synchronisée`, 'Tes tables personnalisées sont maintenant actives dans le moteur de requêtes en mémoire.');
        };
        $('wampDumpBtn').onclick = $('sbExportSqlBtn').onclick = exportWampSqlDump;

        // Écouteurs Atelier DDL/ALTER/UPDATE
        $('ddlCatSel').onchange = () => loadDdlExercise(false);
        $('regenDdlBtn').onclick = () => loadDdlExercise(true);
        $('valDdlBtn').onclick = validateDdlExercise;
        $('solDdlBtn').onclick = () => {
            const ex = DDL_EXERCISES[ddlIdx], box = $('ddlFbBox');
            box.replaceChildren(); box.className = 'fb info';
            const s = document.createElement('strong'); s.style.color = 'var(--sky)'; s.textContent = '📘 Solution de référence';
            const p = document.createElement('p'); p.style.marginTop = '5px'; renderRichText(p, ex.hint);
            const pre = document.createElement('pre'); pre.className = 'sol-pre mono'; renderHighlightedSQL(pre, ex.solution);
            box.append(s, p, pre); box.classList.remove('hidden');
        };
        $('ddlHintBtn').onclick = () => { renderRichText($('ddlHintBox'), `Indice : ${DDL_EXERCISES[ddlIdx].hint}`); $('ddlHintBox').classList.toggle('hidden'); };
        $('clearDdlBtn').onclick = () => { $('ddlEditor').value = ''; $('ddlEditor').focus(); };
        $('ddlEditor').addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); validateDdlExercise(); } });

        // Écouteurs Cours & Scénarios
        $('courseLvlSel').onchange = (e) => renderCourses(e.target.value, currentCourseDomain);
        $('courseDomainSel').onchange = (e) => renderCourses(currentCourseLevel, e.target.value);
        $('courseTopDomSel').onchange = (e) => renderCourses(currentCourseLevel, e.target.value);
        document.querySelectorAll('.lvl-btn').forEach(b => { b.onclick = () => renderCourses(b.dataset.clvl, currentCourseDomain); });
        $('scenarioSel').onchange = (e) => loadScenario(Number(e.target.value) || 0);
        $('nextScenarioBtn').onclick = () => loadScenario(mState.idx + 1);

        // Paramètres & Modale API
        $('settingsBtn').onclick = () => $('settingsModal').classList.remove('hidden');
        $('closeSettingsBtn').onclick = $('doneSettingsBtn').onclick = () => $('settingsModal').classList.add('hidden');
        $('settingsModal').onclick = e => { if (e.target.id === 'settingsModal') $('settingsModal').classList.add('hidden'); };
        $('themeSel').onchange = (e) => applyTheme(e.target.value);
        $('scaleRange').oninput = (e) => { uiPrefs.scale = Number(e.target.value); applyUiPrefs(); };
        $('fontRange').oninput = (e) => { uiPrefs.font = Number(e.target.value); applyUiPrefs(); };
        $('examChk').onchange = (e) => { uiPrefs.examMode = e.target.checked; applyUiPrefs(); startExamTimer(); };
        $('resetUiBtn').onclick = () => { applyTheme('nuit-ardoise'); uiPrefs.scale = 100; uiPrefs.font = 15; uiPrefs.examMode = false; applyUiPrefs(); startExamTimer(); };

        $('resetBtn').onclick = () => { stats = { ok: 0, tot: 0, streak: 0, xp: 0, mcdDone: 0, ddlDone: 0 }; saveStats(); };
        $('regenBtn').onclick = regenerate;
        $('diffSel').onchange = regenerate;
        $('conceptSel').onchange = regenerate;
        $('valBtn').onclick = validate;
        $('solBtn').onclick = () => showFeedback('info', '📘 Solution attendue', cur.hint, cur.solution);
        $('hintBtn').onclick = () => { renderRichText($('hintBox'), `Indice : ${cur.hint}`); $('hintBox').classList.toggle('hidden'); };
        $('clearBtn').onclick = () => { $('editor').value = ''; $('editor').focus(); };
        $('schemaBtn').onclick = () => { $('schemaBtn').textContent = $('schemaBody').classList.toggle('hidden') ? 'Afficher' : 'Replier'; };
        $('closeAlertBtn').onclick = () => $('alertBar').classList.add('hidden');
        $('editor').addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); validate(); } });

        $('apiBtn').onclick = () => { $('apiModal').classList.remove('hidden'); checkAIHealth(); };
        $('closeModalBtn').onclick = $('cancelKeyBtn').onclick = () => $('apiModal').classList.add('hidden');
        $('apiModal').onclick = e => { if (e.target.id === 'apiModal') $('apiModal').classList.add('hidden'); };
        $('checkAIButton').onclick = checkAIHealth;

        buildSchemaUI();
        loadState();
        loadWampState();
        loadDdlExercise(false);
        loadScenario(0);
        renderCourses('Débutant', 'SQL');
        regenerate();
        checkAIHealth();
    })();
