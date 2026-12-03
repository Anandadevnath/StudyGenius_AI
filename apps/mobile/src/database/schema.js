export const SCHEMA_VERSION = 1;

/**
 * Statements to initialize the cache database. Idempotent (IF NOT EXISTS) so
 * running them on every app start is safe.
 * @type {string[]}
 */
export const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS meta (
     key TEXT PRIMARY KEY NOT NULL,
     value TEXT
   );`,
  `CREATE TABLE IF NOT EXISTS cached_notes (
     noteId TEXT PRIMARY KEY NOT NULL,
     ownerUid TEXT NOT NULL,
     title TEXT,
     filePath TEXT,
     fileType TEXT,
     downloadUrl TEXT,
     size INTEGER,
     subject TEXT,
     course TEXT,
     status TEXT,
     pendingSync INTEGER DEFAULT 0,
     createdAt TEXT,
     cachedAt TEXT NOT NULL
   );`,
  `CREATE INDEX IF NOT EXISTS idx_cached_notes_owner
     ON cached_notes (ownerUid, createdAt DESC);`,
  `CREATE TABLE IF NOT EXISTS pending_uploads (
     noteId TEXT PRIMARY KEY NOT NULL,
     ownerUid TEXT NOT NULL,
     title TEXT,
     localUri TEXT,
     mimeType TEXT,
     size INTEGER,
     createdAt TEXT NOT NULL
   );`,
  `CREATE TABLE IF NOT EXISTS cached_planner_sessions (
     sessionId TEXT PRIMARY KEY NOT NULL,
     ownerUid TEXT NOT NULL,
     title TEXT,
     subject TEXT,
     topic TEXT,
     date TEXT,
     startTime TEXT,
     endTime TEXT,
     done INTEGER DEFAULT 0,
     remind INTEGER DEFAULT 0,
     pendingSync INTEGER DEFAULT 0,
     createdAt TEXT,
     cachedAt TEXT NOT NULL
   );`,
  `CREATE INDEX IF NOT EXISTS idx_cached_planner_owner
     ON cached_planner_sessions (ownerUid, date, startTime);`,
];

export default { SCHEMA_VERSION, SCHEMA_STATEMENTS };
