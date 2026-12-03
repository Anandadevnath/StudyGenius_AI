/**
 * Cache fallback tests — the SQLite native module is missing from Expo Go
 * (SDK 53+), so cache.js falls back to an AsyncStorage-backed driver. These
 * tests re-create the native-module-missing failure and verify that drafts
 * and deletion intents still persist across a db reset (an app restart).
 */
import {
  _resetCacheDb,
  addNoteDeletion,
  addPendingUpload,
  cacheNotes,
  clearAllCache,
  clearUserCache,
  getCacheDb,
  getCachedNotes,
  getNoteDeletions,
  getPendingUploads,
  removePendingUpload,
} from '../src/services/database/cache';

jest.mock('expo-sqlite', () => {
  throw new Error("Cannot find native module 'ExpoSQLite'");
});

jest.mock('expo', () => ({ isRunningInExpoGo: () => true }));

jest.mock('@react-native-async-storage/async-storage', () => {
  const mock = require('@react-native-async-storage/async-storage/jest/async-storage-mock');
  return { __esModule: true, ...mock, default: mock };
});

async function flushAsync() {
  await new Promise((resolve) => setImmediate(resolve));
}

describe('cache fallback without SQLite', () => {
  beforeEach(() => _resetCacheDb());
  afterEach(async () => {
    await clearAllCache();
    _resetCacheDb();
  });

  it('resolves to a working handle when the native module is missing', async () => {
    const db = await getCacheDb();

    expect(db).toBeDefined();
    await expect(db.getAllAsync('SELECT 1')).rejects.toThrow(/Unsupported cache query/);
  });

  it('keeps cached notes across a db reset, like an app restart', async () => {
    await cacheNotes('uid-1', [
      {
        noteId: 'n1',
        title: 'Kept',
        fileType: 'application/pdf',
        size: 1200,
        pendingSync: 0,
        createdAt: '2026-01-02T00:00:00.000Z',
      },
    ]);
    await flushAsync(); // let the write-through persist

    _resetCacheDb(); // simulates an app restart

    await expect(getCachedNotes('uid-1')).resolves.toEqual([
      expect.objectContaining({ noteId: 'n1', title: 'Kept', size: 1200 }),
    ]);
    await expect(getCachedNotes('uid-2')).resolves.toEqual([]);
  });

  it('keeps upload drafts and deletion intents across a db reset', async () => {
    await addPendingUpload({
      noteId: 'draft-1',
      ownerUid: 'uid-1',
      title: 'Draft',
      localUri: 'file://draft.pdf',
      mimeType: 'application/pdf',
      size: 10,
    });
    await addNoteDeletion('uid-1', 'gone-1');
    await flushAsync();

    _resetCacheDb();

    await expect(getPendingUploads('uid-1')).resolves.toEqual([
      expect.objectContaining({ noteId: 'draft-1', localUri: 'file://draft.pdf' }),
    ]);
    await expect(getNoteDeletions('uid-1')).resolves.toEqual(['gone-1']);

    await removePendingUpload('draft-1');
    await flushAsync();
    _resetCacheDb();
    await expect(getPendingUploads('uid-1')).resolves.toEqual([]);
  });

  it('clearUserCache removes synced rows but keeps pendingSync drafts', async () => {
    await cacheNotes('uid-1', [
      { noteId: 'synced', title: 'S', pendingSync: 0, createdAt: '2026-01-02T00:00:00.000Z' },
      { noteId: 'draft', title: 'D', pendingSync: 1, createdAt: '2026-01-02T00:00:00.000Z' },
    ]);
    await flushAsync();

    await clearUserCache('uid-1');
    _resetCacheDb();

    const rows = await getCachedNotes('uid-1');
    expect(rows.map((row) => row.noteId)).toEqual(['draft']);
  });

  it('clearAllCache empties every table', async () => {
    await cacheNotes('uid-1', [{ noteId: 'n1', title: 'T', createdAt: '2026-01-02T00:00:00.000Z' }]);
    await addNoteDeletion('uid-1', 'gone-1');
    await flushAsync();

    await clearAllCache();

    await expect(getCachedNotes('uid-1')).resolves.toEqual([]);
    await expect(getNoteDeletions('uid-1')).resolves.toEqual([]);
  });
});
