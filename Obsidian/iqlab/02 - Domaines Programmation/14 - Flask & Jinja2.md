Retour : [[IQ Lab — Cerveau Projet]] | Voir aussi : [[01 - Architecture & Fichiers]], [[02 - Règles & Sécurité]]

## Périmètre pédagogique (`FLASK`)
- **Débutant** : création d'application `Flask(__name__)`, décorateur `@app.route(...)`, retour de réponses JSON (`jsonify`) et rendu de gabarits (`render_template`).
- **Intermédiaire** : méthodes HTTP (`methods=['GET', 'POST']`), lecture du corps JSON (`request.get_json()`), syntaxe Jinja2 (`{{ variable }}`, `{% for %}`, `{% if %}`, héritage `{% extends %}`).
- **Expert** : organisation modulaire avec `Blueprint`, gestionnaires d'erreurs HTTP (`@app.errorhandler`), validation des données et sécurité des formulaires.

## Mots-clés rapides (`CODE_KEYWORDS_BY_DOMAIN.FLASK`)
- `@app.route("/api/`, `methods=["GET", "POST"]`, `request.get_json()`, `jsonify(`, `render_template(`, `{{ item }}`, `{% for x in items %}`