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
     updatedAt TEXT,
     cachedAt TEXT NOT NULL
   );`,
  `CREATE INDEX IF NOT EXISTS idx_cached_planner_owner
     ON cached_planner_sessions (ownerUid, date, startTime);`,
  `CREATE TABLE IF NOT EXISTS cached_quiz_attempts (
     attemptId TEXT PRIMARY KEY NOT NULL,
     ownerUid TEXT NOT NULL,
     title TEXT,
     topic TEXT,
     difficulty TEXT,
     score INTEGER DEFAULT 0,
     total INTEGER DEFAULT 0,
     answersJson TEXT,
     completedAt TEXT,
     pendingSync INTEGER DEFAULT 0,
     cachedAt TEXT NOT NULL
   );`,
  `CREATE INDEX IF NOT EXISTS idx_cached_quiz_attempts_owner
     ON cached_quiz_attempts (ownerUid, completedAt DESC);`,
  // Deletion intents survive restarts and sign-outs until Firestore confirms
  // them, so a stale remote copy cannot bring a deleted session back.
  `CREATE TABLE IF NOT EXISTS planner_deletions (
     sessionId TEXT PRIMARY KEY NOT NULL,
     ownerUid TEXT NOT NULL,
     createdAt TEXT NOT NULL
   );`,
  `CREATE INDEX IF NOT EXISTS idx_planner_deletions_owner
     ON planner_deletions (ownerUid);`,
  // Same idea for notes: a delete made offline must not come back when the
  // stale Firestore document is read on the next load.
  `CREATE TABLE IF NOT EXISTS note_deletions (
     noteId TEXT PRIMARY KEY NOT NULL,
     ownerUid TEXT NOT NULL,
     createdAt TEXT NOT NULL
   );`,
  `CREATE INDEX IF NOT EXISTS idx_note_deletions_owner
     ON note_deletions (ownerUid);`,
  // Saved-summary deletions need the same protection: Firestore remains the
  // source, but a pending intent prevents a failed delete from reappearing.
  `CREATE TABLE IF NOT EXISTS summary_deletions (
     summaryId TEXT PRIMARY KEY NOT NULL,
     ownerUid TEXT NOT NULL,
     createdAt TEXT NOT NULL
   );`,
  `CREATE INDEX IF NOT EXISTS idx_summary_deletions_owner
     ON summary_deletions (ownerUid);`,
];

export default { SCHEMA_VERSION, SCHEMA_STATEMENTS };
