import { SCHEMA_STATEMENTS } from '../../database/schema';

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

async function migrateSchema(db) {
  const hasDownloadUrl = await db
    .getAllAsync(`PRAGMA table_info(cached_notes)`)
    .then((rows) => Array.isArray(rows) && rows.some((c) => c.name === 'downloadUrl'))
    .catch(() => false);
  if (!hasDownloadUrl) {
    await db.execAsync('ALTER TABLE cached_notes ADD COLUMN downloadUrl TEXT');
  }
}

export function _resetCacheDb() {
  dbPromise = null;
}

export async function cacheNotes(ownerUid, notes) {
  const db = await getCacheDb();
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM cached_notes WHERE ownerUid = ?', [ownerUid]);
    for (const note of notes) {
      await db.runAsync(
        `INSERT OR REPLACE INTO cached_notes
           (noteId, ownerUid, title, filePath, fileType, downloadUrl, status, createdAt, cachedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          note.noteId ?? note.id,
          ownerUid,
          note.title ?? '',
          note.filePath ?? '',
          note.fileType ?? '',
          note.downloadUrl ?? '',
          note.status ?? 'ready',
          note.createdAt ?? now,
          now,
        ],
      );
    }
  });
}

export async function getCachedNotes(ownerUid) {
  const db = await getCacheDb();
  return db.getAllAsync('SELECT * FROM cached_notes WHERE ownerUid = ? ORDER BY createdAt DESC', [
    ownerUid,
  ]);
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
  });
}

export async function clearAllCache() {
  const db = await getCacheDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM cached_notes');
    await db.runAsync('DELETE FROM pending_uploads');
  });
}

export default {
  getCacheDb,
  cacheNotes,
  getCachedNotes,
  addPendingUpload,
  getPendingUploads,
  removePendingUpload,
  clearUserCache,
  clearAllCache,
};
