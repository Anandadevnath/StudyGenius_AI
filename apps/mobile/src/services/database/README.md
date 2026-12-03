# services/database/

Expo SQLite offline cache and draft persistence (proposal §11.1).

- `cache.js` — cache service for notes and planner sessions, pending uploads,
  and durable note/summary/planner deletion intents. The DB handle is lazily
  opened and can be injected for tests (`_setCacheDb`).

Schema and migrations live in `src/database/schema.js`. Only selected
user-scoped data and pending operations are cached, not the full Firestore
dataset. Firestore remains the source of truth when available.
