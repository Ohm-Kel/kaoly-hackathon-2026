# Intégration terrain

Les deux routes attendent un POST JSON avec un identifiant issu de `/api/interventions`.
Elles lisent les données via `getIntervention` et ne modifient rien.

- `/api/brief` reçoit `{ visitId }` et renvoie `{ brief: string }` avec des sauts de ligne. Le texte reprend la fiche et les notes sans appel externe au modèle. Le précontrôle ne contient aucune validation de travaux. Les pièces et les points signalés restent à vérifier.
- `/api/conversation` reçoit `{ visitId, messages: Message[] }` et renvoie `{ reply: string, done: boolean, report: ReportFacts | null }`. Voir `lib/types.ts`. Commencer avec `[]`. Conserver chaque réponse exacte sous le rôle `assistant`, ajouter la réponse orale sous le rôle `technician`, puis renvoyer tout le dialogue (60 messages maximum, 4 000 caractères chacun).
- Tant que `done` vaut `false`, le compte rendu est provisoire. Seul un accord explicite après relecture à l’identique permet la confirmation. Le client fournit l’historique, qui ne constitue pas une preuve d’identité. L’application gère séparément la sauvegarde et les validations commerciales.
- Une référence doit figurer dans le catalogue et dans les paroles du technicien. Les pièces non identifiées restent en texte libre. Les quantités de fluide sont en kg.

## Serveur

Configurer `OPENAI_API_KEY` pour la conversation. `OPENAI_MODEL` est facultatif (par défaut `gpt-4.1-mini`, avec sortie JSON structurée). Sur Vercel, la lecture partagée nécessite `SUPABASE_URL` et `SUPABASE_SECRET_KEY`. Garder ces variables côté serveur.

Les erreurs renvoient `{ error: string }` en français. Codes HTTP 400 pour une demande invalide, 404 pour une visite inconnue, 502 pour une réponse inexploitable, 503 pour un service indisponible et 504 pour un délai dépassé.

Depuis `web`, lancer `node --import tsx --test app/api/brief/brief.test.ts app/api/conversation/conversation.test.ts`. Les tests simulent les réponses de l’API OpenAI et utilisent les visites réelles du jeu de données.
