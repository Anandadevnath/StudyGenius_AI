import { isRunningInExpoGo } from 'expo';

import { SCHEMA_STATEMENTS } from '../../database/schema';
import { toDate } from '../../utils/datetime';

let dbPromise = null;

/** Natural key of each cache table (matches the SQLite PRIMARY KEY). */
const TABLE_KEYS = {
  cached_notes: 'noteId',
  cached_planner_sessions: 'sessionId',
  cached_quiz_attempts: 'attemptId',
  pending_uploads: 'noteId',
  planner_deletions: 'sessionId',
  note_deletions: 'noteId',
  summary_deletions: 'summaryId',
};

const CACHE_STORAGE_PREFIX = 'studygenius-cache/';

/**
 * Evaluates this file's closed set of WHERE clauses against a row. Binds `?`
 * parameters positionally and fails loudly on any statement shape it does not
 * know, so a schema change can never silently skip rows.
 */
function evaluateWhere(whereSql, params, row) {
  if (!whereSql) {
    return true;
  }
  let index = 0;
  return whereSql.split(' AND ').every((clause) => {
    const trimmed = clause.trim();
    if (trimmed === 'COALESCE(pendingSync, 0) = 0') {
      return Number(row.pendingSync ?? 0) === 0;
    }
    const match = /^(\w+) = \?$/.exec(trimmed);
    if (!match) {
      throw new Error(`Unsupported cache predicate: ${clause}`);
    }
    return row[match[1]] === params[index++];
  });
}

/** Client-side ORDER BY for the two orderings cache.js requests. */
function sortRows(list, orderBy) {
  if (!orderBy) {
    return list;
  }
  const keys = orderBy.split(',').map((part) => {
    const [column, direction] = part.trim().split(/\s+/);
    return { column, desc: (direction ?? 'ASC').toUpperCase() === 'DESC' };
  });
  return [...list].sort((left, right) => {
    for (const { column, desc } of keys) {
      const a = left[column] ?? '';
      const b = right[column] ?? '';
      if (a === b) continue;
      return desc ? (a < b ? 1 : -1) : a < b ? -1 : 1;
    }
    return 0;
  });
}

/**
 * Fallback driver used when the SQLite native module is unavailable (Expo Go
 * since SDK 53). It interprets exactly the statement shapes this file issues
 * and persists every table through AsyncStorage, so upload drafts and
 * deletion intents survive restarts and sign-outs even without SQLite.
 */
function createAsyncStorageDb() {
  const storage = require('@react-native-async-storage/async-storage').default;

  const tables = new Map();
  const loaded = new Map();

  const loadTable = (name) => {
    if (!loaded.has(name)) {
      loaded.set(
        name,
        Promise.resolve(storage.getItem(CACHE_STORAGE_PREFIX + name))
          .then((raw) => tables.set(name, raw ? JSON.parse(raw) : []))
          .catch(() => tables.set(name, [])),
      );
    }
    return loaded.get(name);
  };

  const persistTable = (name) => {
    storage
      .setItem(CACHE_STORAGE_PREFIX + name, JSON.stringify(tables.get(name) ?? []))
      .catch(() => {
        // Persistence is best-effort; the in-memory copy stays authoritative.
      });
  };

  const insertOrReplace = (name, columns, params) => {
    const keyColumn = TABLE_KEYS[name];
    if (!keyColumn) {
      throw new Error(`Unknown cache table: ${name}`);
    }
    const row = {};
    columns.forEach((column, index) => {
      row[column] = params[index] ?? null;
    });
    const list = tables.get(name) ?? [];
    const keyIndex = list.findIndex((existing) => existing[keyColumn] === row[keyColumn]);
    if (keyIndex >= 0) {
      list[keyIndex] = row;
    } else {
      list.push(row);
    }
    tables.set(name, list);
    persistTable(name);
  };

  return {
    execAsync: async () => {},
    withTransactionAsync: async (fn) => fn(),
    runAsync: async (sql, params = []) => {
      const statement = sql.replace(/\s+/g, ' ').trim();
      const insert = /^INSERT OR REPLACE INTO (\w+) \(([^)]+)\) VALUES \((?:\?)(?:, \?)*\)$/.exec(
        statement,
      );
      if (insert) {
        const [, name, columnList] = insert;
        await loadTable(name);
        insertOrReplace(name, columnList.split(',').map((column) => column.trim()), params);
        return;
      }
      const del = /^DELETE FROM (\w+)(?: WHERE (.+))?$/.exec(statement);
      if (del) {
        const [, name, whereSql = ''] = del;
        await loadTable(name);
        tables.set(
          name,
          (tables.get(name) ?? []).filter((row) => !evaluateWhere(whereSql, params, row)),
        );
        persistTable(name);
        return;
      }
      throw new Error(`Unsupported cache statement: ${sql}`);
    },
    getAllAsync: async (sql, params = []) => {
      const statement = sql.replace(/\s+/g, ' ').trim();
      const select = /^SELECT (\*|\w+) FROM (\w+)(?: WHERE (.+?))?(?: ORDER BY (.+))?$/.exec(
        statement,
      );
      if (!select) {
        throw new Error(`Unsupported cache query: ${sql}`);
      }
      const [, projection, name, whereSql = '', orderBy = ''] = select;
      await loadTable(name);
      const filtered = (tables.get(name) ?? []).filter((row) =>
        evaluateWhere(whereSql, params, row),
      );
      const sorted = sortRows(filtered, orderBy);
      if (projection === '*') {
        return sorted.map((row) => ({ ...row }));
      }
      return sorted.map((row) => ({ [projection]: row[projection] }));
    },
  };
}

export function getCacheDb() {
  if (!dbPromise) {
    if (isRunningInExpoGo()) {
      // Expo Go does not include ExpoSQLite. Skip importing it entirely so its
      // missing native module never reaches the runtime error reporter.
      dbPromise = Promise.resolve(createAsyncStorageDb());
    } else {
      dbPromise = (async () => {
        try {
          const SQLite = require('expo-sqlite');
          const db = await SQLite.openDatabaseAsync('studygenius-cache.db');
          for (const statement of SCHEMA_STATEMENTS) {
            await db.execAsync(statement);
          }
          await migrateSchema(db);
          return db;
        } catch (_error) {
          // Fall back if the native database module is unavailable.
          return createAsyncStorageDb();
        }
      })();
    }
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
    ['cached_notes', 'downloadUrl', 'TEXT'],
    ['cached_notes', 'size', 'INTEGER'],
    ['cached_notes', 'subject', 'TEXT'],
    ['cached_notes', 'course', 'TEXT'],
    ['cached_notes', 'pendingSync', 'INTEGER DEFAULT 0'],
    ['cached_planner_sessions', 'updatedAt', 'TEXT'],
  ];

  for (const [table, column, type] of columns) {
    if (!(await hasColumn(db, table, column))) {
      await db.execAsync(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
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
            done, remind, pendingSync, createdAt, updatedAt, cachedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
          session.updatedAt ? toIsoString(session.updatedAt, now) : '',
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

export async function cacheQuizAttempt(attempt) {
  const db = await getCacheDb();
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT OR REPLACE INTO cached_quiz_attempts
       (attemptId, ownerUid, title, topic, difficulty, score, total, answersJson, completedAt, pendingSync, cachedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      attempt.attemptId,
      attempt.ownerUid,
      toText(attempt.title),
      toText(attempt.topic),
      toText(attempt.difficulty),
      Math.max(0, Number(attempt.score) || 0),
      Math.max(0, Number(attempt.total) || 0),
      JSON.stringify(Array.isArray(attempt.answers) ? attempt.answers : []),
      toIsoString(attempt.completedAt, now),
      attempt.pendingSync ? 1 : 0,
      now,
    ],
  );
}

export async function getCachedQuizAttempts(ownerUid) {
  const db = await getCacheDb();
  const rows = await db.getAllAsync(
    'SELECT * FROM cached_quiz_attempts WHERE ownerUid = ? ORDER BY completedAt DESC',
    [ownerUid],
  );
  return rows.map((row) => {
    let answers = [];
    try {
      answers = JSON.parse(row.answersJson || '[]');
    } catch (_error) {
      answers = [];
    }
    return { ...row, answers, pendingSync: Boolean(row.pendingSync) };
  });
}

/** Records that a session should stay deleted until Firestore confirms it. */
export async function addPlannerDeletion(ownerUid, sessionId) {
  const db = await getCacheDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO planner_deletions (sessionId, ownerUid, createdAt)
     VALUES (?, ?, ?)`,
    [sessionId, ownerUid, new Date().toISOString()],
  );
}

/** Returns the ids of sessions whose remote deletion still needs a retry. */
export async function getPlannerDeletions(ownerUid) {
  const db = await getCacheDb();
  const rows = await db.getAllAsync('SELECT sessionId FROM planner_deletions WHERE ownerUid = ?', [
    ownerUid,
  ]);
  return rows.map((row) => row.sessionId);
}

export async function removePlannerDeletion(ownerUid, sessionId) {
  const db = await getCacheDb();
  await db.runAsync('DELETE FROM planner_deletions WHERE ownerUid = ? AND sessionId = ?', [
    ownerUid,
    sessionId,
  ]);
}

/** Records that a note should stay deleted until Firestore confirms it. */
export async function addNoteDeletion(ownerUid, noteId) {
  const db = await getCacheDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO note_deletions (noteId, ownerUid, createdAt)
     VALUES (?, ?, ?)`,
    [noteId, ownerUid, new Date().toISOString()],
  );
}

/** Returns the ids of notes whose remote deletion still needs a retry. */
export async function getNoteDeletions(ownerUid) {
  const db = await getCacheDb();
  const rows = await db.getAllAsync('SELECT noteId FROM note_deletions WHERE ownerUid = ?', [
    ownerUid,
  ]);
  return rows.map((row) => row.noteId);
}

export async function removeNoteDeletion(ownerUid, noteId) {
  const db = await getCacheDb();
  await db.runAsync('DELETE FROM note_deletions WHERE ownerUid = ? AND noteId = ?', [
    ownerUid,
    noteId,
  ]);
}

/** Records that a saved summary should stay deleted until Firestore confirms it. */
export async function addSummaryDeletion(ownerUid, summaryId) {
  const db = await getCacheDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO summary_deletions (summaryId, ownerUid, createdAt)
     VALUES (?, ?, ?)`,
    [summaryId, ownerUid, new Date().toISOString()],
  );
}

/** Returns the ids of saved summaries whose remote deletion still needs a retry. */
export async function getSummaryDeletions(ownerUid) {
  const db = await getCacheDb();
  const rows = await db.getAllAsync('SELECT summaryId FROM summary_deletions WHERE ownerUid = ?', [
    ownerUid,
  ]);
  return rows.map((row) => row.summaryId);
}

export async function removeSummaryDeletion(ownerUid, summaryId) {
  const db = await getCacheDb();
  await db.runAsync('DELETE FROM summary_deletions WHERE ownerUid = ? AND summaryId = ?', [
    ownerUid,
    summaryId,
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
    // Only drop rows that already reached Firestore. Unsynced notes, planner
    // sessions, and upload drafts must survive a sign-out so they can be
    // retried on the next login instead of being lost.
    await db.runAsync(
      'DELETE FROM cached_notes WHERE ownerUid = ? AND COALESCE(pendingSync, 0) = 0',
      [ownerUid],
    );
    await db.runAsync(
      'DELETE FROM cached_planner_sessions WHERE ownerUid = ? AND COALESCE(pendingSync, 0) = 0',
      [ownerUid],
    );
    await db.runAsync(
      'DELETE FROM cached_quiz_attempts WHERE ownerUid = ? AND COALESCE(pendingSync, 0) = 0',
      [ownerUid],
    );
  });
}

export async function clearAllCache() {
  const db = await getCacheDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM cached_notes');
    await db.runAsync('DELETE FROM pending_uploads');
    await db.runAsync('DELETE FROM cached_planner_sessions');
    await db.runAsync('DELETE FROM cached_quiz_attempts');
    await db.runAsync('DELETE FROM note_deletions');
    await db.runAsync('DELETE FROM planner_deletions');
    await db.runAsync('DELETE FROM summary_deletions');
  });
}

export default {
  getCacheDb,
  cacheNotes,
  getCachedNotes,
  cachePlannerSessions,
  getCachedPlannerSessions,
  cacheQuizAttempt,
  getCachedQuizAttempts,
  addPlannerDeletion,
  getPlannerDeletions,
  removePlannerDeletion,
  addNoteDeletion,
  getNoteDeletions,
  removeNoteDeletion,
  addSummaryDeletion,
  getSummaryDeletions,
  removeSummaryDeletion,
  addPendingUpload,
  getPendingUploads,
  removePendingUpload,
  clearUserCache,
  clearAllCache,
  toIsoString,
};
