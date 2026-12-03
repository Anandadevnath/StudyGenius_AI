/**
 * SQLite cache service tests — uses an injected fake database handle so no
 * native expo-sqlite is required. Verifies SQL/params and data flow.
 */
import {
  _setCacheDb,
  _resetCacheDb,
  cacheNotes,
  getCachedNotes,
  cachePlannerSessions,
  getCachedPlannerSessions,
  addPendingUpload,
  removePendingUpload,
  clearUserCache,
} from '../src/services/database/cache';

function makeFakeDb() {
  return {
    execAsync: jest.fn().mockResolvedValue(),
    runAsync: jest.fn().mockResolvedValue(),
    getAllAsync: jest.fn().mockResolvedValue([]),
    withTransactionAsync: jest.fn(async (fn) => fn()),
  };
}

describe('cache service', () => {
  let db;

  beforeEach(() => {
    db = makeFakeDb();
    _setCacheDb(db);
  });

  afterEach(() => _resetCacheDb());

  it('cacheNotes clears then inserts each note for the owner', async () => {
    await cacheNotes('uid-1', [{ noteId: 'n1', title: 'T', fileType: 'application/pdf' }]);

    expect(db.runAsync).toHaveBeenCalledWith('DELETE FROM cached_notes WHERE ownerUid = ?', [
      'uid-1',
    ]);
    expect(db.runAsync).toHaveBeenCalledWith(
      expect.stringContaining('INSERT OR REPLACE INTO cached_notes'),
      expect.arrayContaining(['n1', 'uid-1', 'T']),
    );
  });

  it('cacheNotes normalizes Firestore timestamps and keeps file size', async () => {
    const createdAt = { toDate: () => new Date('2026-01-02T03:04:05.000Z') };

    await cacheNotes('uid-1', [
      { noteId: 'n1', title: 'T', size: 42, createdAt, subject: 'CS 401' },
    ]);

    const insert = db.runAsync.mock.calls.find((call) =>
      String(call[0]).includes('INSERT OR REPLACE INTO cached_notes'),
    );
    expect(insert[1]).toEqual(
      expect.arrayContaining(['n1', 'uid-1', 'T', 42, 'CS 401', '2026-01-02T03:04:05.000Z']),
    );
  });

  it('getCachedNotes filters by owner', async () => {
    await getCachedNotes('uid-1');
    expect(db.getAllAsync).toHaveBeenCalledWith(expect.stringContaining('WHERE ownerUid = ?'), [
      'uid-1',
    ]);
  });

  it('cachePlannerSessions clears then inserts each session for the owner', async () => {
    await cachePlannerSessions('uid-1', [
      {
        id: 's1',
        title: 'Raft Review',
        date: '2026-12-03',
        startTime: '09:00',
        endTime: '10:00',
        pendingSync: true,
      },
    ]);

    expect(db.runAsync).toHaveBeenCalledWith(
      'DELETE FROM cached_planner_sessions WHERE ownerUid = ?',
      ['uid-1'],
    );
    const insert = db.runAsync.mock.calls.find((call) =>
      String(call[0]).includes('INSERT OR REPLACE INTO cached_planner_sessions'),
    );
    expect(insert[1]).toEqual(
      expect.arrayContaining(['s1', 'uid-1', 'Raft Review', '2026-12-03', '09:00', '10:00', 1]),
    );
  });

  it('getCachedPlannerSessions restores ids and boolean flags', async () => {
    db.getAllAsync.mockResolvedValue([{ sessionId: 's1', done: 1, remind: 0, pendingSync: 1 }]);

    const sessions = await getCachedPlannerSessions('uid-1');

    expect(sessions[0]).toMatchObject({
      id: 's1',
      done: true,
      remind: false,
      pendingSync: true,
    });
    expect(db.getAllAsync).toHaveBeenCalledWith(expect.stringContaining('WHERE ownerUid = ?'), [
      'uid-1',
    ]);
  });

  it('addPendingUpload stores a draft row', async () => {
    await addPendingUpload({ noteId: 'p1', ownerUid: 'uid-1', localUri: 'file://a', size: 5 });
    expect(db.runAsync).toHaveBeenCalledWith(
      expect.stringContaining('INSERT OR REPLACE INTO pending_uploads'),
      expect.arrayContaining(['p1', 'uid-1', 'file://a']),
    );
  });

  it('removePendingUpload deletes by noteId', async () => {
    await removePendingUpload('p1');
    expect(db.runAsync).toHaveBeenCalledWith('DELETE FROM pending_uploads WHERE noteId = ?', [
      'p1',
    ]);
  });

  it('clearUserCache clears notes, uploads, and planner sessions for the owner', async () => {
    await clearUserCache('uid-1');
    expect(db.runAsync).toHaveBeenCalledWith('DELETE FROM cached_notes WHERE ownerUid = ?', [
      'uid-1',
    ]);
    expect(db.runAsync).toHaveBeenCalledWith('DELETE FROM pending_uploads WHERE ownerUid = ?', [
      'uid-1',
    ]);
    expect(db.runAsync).toHaveBeenCalledWith(
      'DELETE FROM cached_planner_sessions WHERE ownerUid = ?',
      ['uid-1'],
    );
  });
});
