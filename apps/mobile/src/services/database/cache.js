import { SCHEMA_STATEMENTS } from '../../database/schema';
import { toDate } from '../../utils/datetime';

let dbPromise = null;

export function getCacheDb() {
  if (!dbPromise) {
    dbPromise = (async () => {
      const SQLite = require('expo-sqlite');
      const db = await SQLite.openDatabaseAsync('studygenius-cache.db');
      for (const statement of SCHEMA_STATEMENTS) {
        await db.execAsync(statement);
      }
      await migrateSchema(db);
      return db;
    })();
  }
  return dbPromise;
}

export function _setCacheDb(handle) {
  dbPromise = Promise.resolve(handle);
}

async function hasColumn(db, table, column) {
  return db
    .getAllAsync(`PRAGMA table_info(${table})`)
    .then((rows) => Array.isArray(rows) && rows.some((c) => c.name === column))
    .catch(() => false);
}

async function migrateSchema(db) {
  const columns = [
    ['downloadUrl', 'TEXT'],
    ['size', 'INTEGER'],
    ['subject', 'TEXT'],
    ['course', 'TEXT'],
    ['pendingSync', 'INTEGER DEFAULT 0'],
  ];

  for (const [column, type] of columns) {
    if (!(await hasColumn(db, 'cached_notes', column))) {
      await db.execAsync(`ALTER TABLE cached_notes ADD COLUMN ${column} ${type}`);
    }
  }
}

export function _resetCacheDb() {
  dbPromise = null;
}

/** Converts Firestore timestamps, Date objects, and strings into an ISO string. */
export function toIsoString(value, fallback = new Date().toISOString()) {
  if (typeof value === 'string') return value;
  return toDate(value)?.toISOString() ?? fallback;
}

function toText(value) {
  return value == null ? '' : String(value);
}

function toSize(value) {
  const size = Number(value);
  return Number.isFinite(size) && size >= 0 ? size : null;
}

export async function cacheNotes(ownerUid, notes) {
  const db = await getCacheDb();
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM cached_notes WHERE ownerUid = ?', [ownerUid]);
    for (const note of notes) {
      await db.runAsync(
        `INSERT OR REPLACE INTO cached_notes
           (noteId, ownerUid, title, filePath, fileType, downloadUrl, size, subject, course, status, pendingSync, createdAt, cachedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          note.noteId ?? note.id,
          ownerUid,
          toText(note.title),
          toText(note.filePath),
          toText(note.fileType),
          toText(note.downloadUrl),
          toSize(note.size),
          toText(note.subject),
          toText(note.course),
          toText(note.status || 'ready'),
          note.pendingSync ? 1 : 0,
          toIsoString(note.createdAt, now),
          now,
        ],
      );
    }
  });
}

export async function getCachedNotes(ownerUid) {
  const db = await getCacheDb();
  const rows = await db.getAllAsync(
    'SELECT * FROM cached_notes WHERE ownerUid = ? ORDER BY createdAt DESC',
    [ownerUid],
  );
  return rows.map((row) => ({ ...row, pendingSync: Boolean(row.pendingSync) }));
}

export async function cachePlannerSessions(ownerUid, sessions) {
  const db = await getCacheDb();
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM cached_planner_sessions WHERE ownerUid = ?', [ownerUid]);
    for (const session of sessions) {
      await db.runAsync(
        `INSERT OR REPLACE INTO cached_planner_sessions
           (sessionId, ownerUid, title, subject, topic, date, startTime, endTime,
            done, remind, pendingSync, createdAt, cachedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          session.sessionId ?? session.id,
          ownerUid,
          toText(session.title),
          toText(session.subject),
          toText(session.topic),
          toText(session.date),
          toText(session.startTime),
          toText(session.endTime),
          session.done ? 1 : 0,
          session.remind ? 1 : 0,
          session.pendingSync ? 1 : 0,
          toIsoString(session.createdAt, now),
          now,
        ],
      );
    }
  });
}

export async function getCachedPlannerSessions(ownerUid) {
  const db = await getCacheDb();
  const rows = await db.getAllAsync(
    `SELECT * FROM cached_planner_sessions
      WHERE ownerUid = ?
      ORDER BY date ASC, startTime ASC`,
    [ownerUid],
  );
  return rows.map((row) => ({
    ...row,
    id: row.sessionId,
    done: Boolean(row.done),
    remind: Boolean(row.remind),
    pendingSync: Boolean(row.pendingSync),
  }));
}

export async function addPendingUpload(draft) {
  const db = await getCacheDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO pending_uploads
       (noteId, ownerUid, title, localUri, mimeType, size, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      draft.noteId,
      draft.ownerUid,
      draft.title ?? '',
      draft.localUri,
      draft.mimeType ?? '',
      draft.size ?? 0,
      new Date().toISOString(),
    ],
  );
}

export async function getPendingUploads(ownerUid) {
  const db = await getCacheDb();
  return db.getAllAsync('SELECT * FROM pending_uploads WHERE ownerUid = ?', [ownerUid]);
}

export async function removePendingUpload(noteId) {
  const db = await getCacheDb();
  await db.runAsync('DELETE FROM pending_uploads WHERE noteId = ?', [noteId]);
}

export async function clearUserCache(ownerUid) {
  const db = await getCacheDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM cached_notes WHERE ownerUid = ?', [ownerUid]);
    await db.runAsync('DELETE FROM pending_uploads WHERE ownerUid = ?', [ownerUid]);
    await db.runAsync('DELETE FROM cached_planner_sessions WHERE ownerUid = ?', [ownerUid]);
  });
}

export async function clearAllCache() {
  const db = await getCacheDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM cached_notes');
    await db.runAsync('DELETE FROM pending_uploads');
    await db.runAsync('DELETE FROM cached_planner_sessions');
  });
}

export default {
  getCacheDb,
  cacheNotes,
  getCachedNotes,
  cachePlannerSessions,
  getCachedPlannerSessions,
  addPendingUpload,
  getPendingUploads,
  removePendingUpload,
  clearUserCache,
  clearAllCache,
  toIsoString,
};
