# Discord & Feedback Integration

## Canal
- **Discord Channel** : `#feedbacks`

## Flux de données
1. **Frontend** : L'utilisateur envoie un message via la boîte à idées (interface `ideaModal`).
2. **Rate-limiting** : Cooldown client de **30 s** (stocké en `iqlab_v1_feedback_last_sent`).
3. **Worker** :
   - Reçoit le message via `POST /api/feedback`.
   - Vérifie la validité (non vide, longueur suffisante).
   - Envoie une requête POST au webhook Discord (`DISCORD_WEBHOOK_URL`).
4. **Sécurité** : Le Webhook est stocké uniquement comme secret côté Worker (pas de fuite côté client).

## Configuration
- **Variable** : `DISCORD_WEBHOOK_URL`
- **Routage** : `/api/feedback`
