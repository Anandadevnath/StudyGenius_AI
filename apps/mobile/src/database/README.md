# database/

SQLite (expo-sqlite) schema and local persistence helpers for selected offline
data (proposal §11.1).

- `schema.js` — versioned SQLite tables for cached notes, planner sessions,
  pending uploads, and durable deletion intents. Applied by
  `services/database/cache.js` when the database opens.

Firestore remains the source of truth when configured; SQLite supports
cache-first display and recovery of pending changes. The cloud record shape is
documented in `docs/architecture/data-model.md`.
