Retour : [[IQ Lab — Cerveau Projet]] | Voir aussi : [[01 - Architecture & Fichiers]], [[02 - Règles & Sécurité]]

## Système d'XP, score, série et mode Examen
- **Calcul des niveaux** : 1 niveau par tranche de **100 XP** (`Math.floor(xp / 100) + 1`).
- **Indicateurs d'en-tête** : `#lvlDisp`, `#xpDisp`, `#scoreDisp` (`scoreOk / scoreTotal`), `#streakDisp` (`streak 🔥`) et `#modePill`.
- **Mode Examen** : minuteur de **90 secondes** avec bonus de **+10 XP** si validé dans le temps imparti.
- **Garde anti-cumul d'XP** :
  - Chaque atelier mémorise les identifiants déjà réussis (`solvedIds`, `solvedDdlIds`, `solvedCodeIds`, `solvedModelSteps` avec `${sc.id}_s1/_s2/_s3`).
  - Lors d'une re-validation d'un exercice déjà résolu, aucun XP, score ou série supplémentaire n'est attribué (`firstTime` / `first`).

## Persistance locale et synchronisation des comptes
- **Clés `localStorage`** :
  - `iqlab_v1_state` : état complet (XP, score, série, exercices résolus, badges, onglet actif, kit de schéma, mode de génération, réglages UI et état WAMP).
  - `iqlab_v1_accounts` / `iqlab_v1_session` (et jeton d'authentification) : gestion des comptes utilisateurs.
  - `iqlab_v1_feedback_last_sent` : horodatage du dernier envoi de feedback.
- **Synchronisation distante (Worker + D1 `iqlab_db`)** :
  - Routes `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/progress` et `PUT /api/progress` (avec en-tête `Authorization: Bearer <token>`).
  - Permet de retrouver sa progression d'un appareil à l'autre tout en gardant un repli local immédiat.

## Réglages UI et boîte à idées
- **Barre supérieure (`.topbar`)** : alignée sur une seule ligne (`∞ IQ Lab`, `#modePill` à gauche ; pilules XP/Score/Série et boutons IA, `👤 Compte`, `⚙️ Paramètres`, `↺` à droite).
- **Personnalisation (`settingsModal`)** : thèmes (dont `nuit-ardoise` par défaut), échelle (`85 %` à `120 %`), taille de police (`12 px` à `26 px`), style typographique (`FONT_STYLES`), italique et mode Examen (`#examChk`).
- **Boîte à idées (`ideaModal` -> `POST /api/feedback`)** : envoie catégorie, pseudo et message vers le salon Discord `#feedbacks`, avec filtrage anti-faible effort, anti-doublon immédiat et cooldown de **30 secondes** (`FEEDBACK_COOLDOWN_MS = 30000`).