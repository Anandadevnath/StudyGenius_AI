import {
  createPlannerSession,
  listPlannerSessions,
  updatePlannerSession,
  deletePlannerSession,
} from '../src/services/firebase/planner';
import {
  cachePlannerSessions,
  getCachedPlannerSessions,
  addPlannerDeletion,
  getPlannerDeletions,
  removePlannerDeletion,
} from '../src/services/database/cache';
import {
  usePlannerStore,
  selectFocus,
  selectLoad,
  selectRecommendation,
  todayKey,
  addDaysToKey,
  getWeekDays,
  formatTimeRange,
} from '../src/stores/plannerStore';

jest.mock('../src/services/firebase/planner', () => ({
  createPlannerSession: jest.fn(),
  listPlannerSessions: jest.fn(),
  updatePlannerSession: jest.fn(),
  deletePlannerSession: jest.fn(),
  makeSessionId: jest.fn(() => 's2'),
}));

jest.mock('../src/services/database/cache', () => ({
  cachePlannerSessions: jest.fn().mockResolvedValue(),
  getCachedPlannerSessions: jest.fn().mockResolvedValue([]),
  addPlannerDeletion: jest.fn().mockResolvedValue(),
  getPlannerDeletions: jest.fn().mockResolvedValue([]),
  removePlannerDeletion: jest.fn().mockResolvedValue(),
}));

jest.mock('../src/services/notifications/studyReminder', () => ({
  cancelPlannerReminder: jest.fn().mockResolvedValue(),
  reconcilePlannerReminders: jest.fn().mockResolvedValue(),
  schedulePlannerReminder: jest.fn().mockResolvedValue('reminder-1'),
}));

const baseSession = {
  id: 's1',
  sessionId: 's1',
  ownerUid: 'uid-1',
  title: 'Raft Review',
  subject: 'CS 401',
  topic: 'Consensus',
  date: todayKey(),
  startTime: '09:00',
  endTime: '10:00',
  done: false,
  remind: false,
};

beforeEach(() => {
  jest.clearAllMocks();
  getCachedPlannerSessions.mockResolvedValue([]);
  getPlannerDeletions.mockResolvedValue([]);
  usePlannerStore.getState().reset();
});

const { schedulePlannerReminder } = require('../src/services/notifications/studyReminder');

describe('plannerStore', () => {
  it('toggleSession updates the UI before a slow reminder finishes', async () => {
    usePlannerStore.setState({ sessions: [{ ...baseSession, done: true, remind: true }] });
    schedulePlannerReminder.mockReturnValue(new Promise(() => {}));
    updatePlannerSession.mockResolvedValue();

    await usePlannerStore.getState().toggleSession({ sessionId: 's1', ownerUid: 'uid-1' });

    expect(usePlannerStore.getState().sessions[0].done).toBe(false);
  });

  it('updateSession reverts the reminder when scheduling is refused', async () => {
    usePlannerStore.setState({ sessions: [{ ...baseSession, remind: false }] });
    schedulePlannerReminder.mockRejectedValueOnce(new Error('Notifications are off'));

    await expect(
      usePlannerStore
        .getState()
        .updateSession({ sessionId: 's1', ownerUid: 'uid-1', updates: { remind: true } }),
    ).rejects.toThrow('Notifications are off');

    expect(usePlannerStore.getState().sessions[0].remind).toBe(false);
  });

  it('load sets sessions from Firestore', async () => {
    listPlannerSessions.mockResolvedValue([baseSession]);

    await usePlannerStore.getState().load('uid-1');

    expect(listPlannerSessions).toHaveBeenCalledWith('uid-1');
    expect(usePlannerStore.getState().sessions).toEqual([{ ...baseSession, pendingSync: false }]);
    expect(usePlannerStore.getState().status).toBe('idle');
  });

  it('load keeps sessions added while the request was in flight', async () => {
    let resolveLoad;
    listPlannerSessions.mockReturnValue(
      new Promise((resolve) => {
        resolveLoad = resolve;
      }),
    );
    createPlannerSession.mockResolvedValue({});

    const loadPromise = usePlannerStore.getState().load('uid-1');
    await usePlannerStore.getState().addSession({
      ownerUid: 'uid-1',
      session: {
        title: 'Raft Review',
        date: todayKey(),
        startTime: '09:00',
        endTime: '10:00',
      },
    });

    resolveLoad([baseSession]);
    await loadPromise;

    expect(usePlannerStore.getState().sessions.map((s) => s.id)).toEqual(['s2', 's1']);
  });

  it('load does not restore a session deleted while the request was in flight', async () => {
    usePlannerStore.setState({ sessions: [baseSession] });
    let resolveLoad;
    listPlannerSessions.mockReturnValue(
      new Promise((resolve) => {
        resolveLoad = resolve;
      }),
    );
    deletePlannerSession.mockResolvedValue();

    const loadPromise = usePlannerStore.getState().load('uid-1');
    await usePlannerStore.getState().removeSession({ sessionId: 's1', ownerUid: 'uid-1' });

    resolveLoad([baseSession]);
    await loadPromise;

    expect(usePlannerStore.getState().sessions).toEqual([]);
  });

  it('load prefers a pending local edit over the older remote copy', async () => {
    usePlannerStore.setState({
      sessions: [{ ...baseSession, done: true, pendingSync: true }],
    });
    listPlannerSessions.mockResolvedValue([{ ...baseSession, done: false }]);
    createPlannerSession.mockRejectedValue(new Error('offline'));

    await usePlannerStore.getState().load('uid-1');

    const session = usePlannerStore.getState().sessions[0];
    expect(session.done).toBe(true);
    expect(session.pendingSync).toBe(true);
  });

  it('addSession creates and prepends the session', async () => {
    const created = { ...baseSession, id: 's2', sessionId: 's2' };
    createPlannerSession.mockResolvedValue(created);

    await usePlannerStore.getState().addSession({
      ownerUid: 'uid-1',
      session: {
        title: 'Raft Review',
        subject: 'CS 401',
        date: todayKey(),
        startTime: '09:00',
        endTime: '10:00',
      },
    });

    expect(createPlannerSession).toHaveBeenCalled();
    expect(usePlannerStore.getState().sessions[0].id).toBe('s2');
    expect(usePlannerStore.getState().sessions[0].title).toBe('Raft Review');
  });

  it('addSession keeps the session locally when persistence fails', async () => {
    createPlannerSession.mockRejectedValue(new Error('offline'));

    const result = await usePlannerStore.getState().addSession({
      ownerUid: 'uid-1',
      session: {
        title: 'Raft Review',
        date: todayKey(),
        startTime: '09:00',
        endTime: '10:00',
      },
    });

    expect(result.pendingSync).toBe(true);
    expect(usePlannerStore.getState().sessions).toHaveLength(1);
    expect(usePlannerStore.getState().sessions[0].pendingSync).toBe(true);
    expect(cachePlannerSessions).toHaveBeenCalled();
  });

  it('addSession returns immediately while Firestore is still pending', async () => {
    jest.useFakeTimers();
    createPlannerSession.mockReturnValue(new Promise(() => {}));

    try {
      const result = await usePlannerStore.getState().addSession({
        ownerUid: 'uid-1',
        session: {
          title: 'Raft Review',
          date: todayKey(),
          startTime: '09:00',
          endTime: '10:00',
        },
      });

      expect(result.pendingSync).toBe(true);
      expect(usePlannerStore.getState().sessions).toHaveLength(1);
    } finally {
      jest.useRealTimers();
    }
  });

  it('addSession rejects a session dated in the past', async () => {
    await expect(
      usePlannerStore.getState().addSession({
        ownerUid: 'uid-1',
        session: {
          title: 'Old session',
          date: addDaysToKey(todayKey(), -1),
          startTime: '09:00',
          endTime: '10:00',
        },
      }),
    ).rejects.toThrow(/past/);
    expect(createPlannerSession).not.toHaveBeenCalled();
    expect(usePlannerStore.getState().sessions).toEqual([]);
  });

  it('toggleSession keeps the completion locally when persistence fails', async () => {
    usePlannerStore.setState({ sessions: [{ ...baseSession, done: false }] });
    updatePlannerSession.mockRejectedValue(new Error('offline'));

    const result = await usePlannerStore.getState().toggleSession({
      sessionId: 's1',
      ownerUid: 'uid-1',
    });

    expect(result.done).toBe(true);
    expect(result.pendingSync).toBe(true);
    expect(usePlannerStore.getState().sessions[0].done).toBe(true);
    expect(usePlannerStore.getState().sessions[0].pendingSync).toBe(true);
    expect(cachePlannerSessions).toHaveBeenCalled();
  });

  it('toggleSession flips done and marks the session synced on success', async () => {
    usePlannerStore.setState({ sessions: [{ ...baseSession, done: false }] });
    updatePlannerSession.mockResolvedValue({});

    await usePlannerStore.getState().toggleSession({ sessionId: 's1', ownerUid: 'uid-1' });

    expect(updatePlannerSession).toHaveBeenCalledWith({
      sessionId: 's1',
      ownerUid: 'uid-1',
      updates: { done: true },
    });
    expect(usePlannerStore.getState().sessions[0].done).toBe(true);
    expect(usePlannerStore.getState().sessions[0].pendingSync).toBe(false);
  });

  it('load cannot overwrite a completion that is still being saved', async () => {
    usePlannerStore.setState({ sessions: [{ ...baseSession, done: false }] });
    let resolveUpdate;
    updatePlannerSession.mockReturnValue(
      new Promise((resolve) => {
        resolveUpdate = resolve;
      }),
    );
    listPlannerSessions.mockResolvedValue([{ ...baseSession, done: false }]);
    createPlannerSession.mockRejectedValue(new Error('offline'));

    const toggle = usePlannerStore.getState().toggleSession({ sessionId: 's1', ownerUid: 'uid-1' });
    expect(usePlannerStore.getState().sessions[0]).toMatchObject({
      done: true,
      pendingSync: true,
    });

    await usePlannerStore.getState().load('uid-1');
    expect(usePlannerStore.getState().sessions[0].done).toBe(true);

    resolveUpdate({});
    await toggle;
    expect(usePlannerStore.getState().sessions[0]).toMatchObject({
      done: true,
      pendingSync: false,
    });
  });

  it('load keeps a local completion even if the server responds after it saved', async () => {
    usePlannerStore.setState({ sessions: [{ ...baseSession, done: false }] });
    let resolveLoad;
    let resolveUpdate;
    listPlannerSessions.mockReturnValue(
      new Promise((resolve) => {
        resolveLoad = resolve;
      }),
    );
    updatePlannerSession.mockReturnValue(
      new Promise((resolve) => {
        resolveUpdate = resolve;
      }),
    );

    const loadPromise = usePlannerStore.getState().load('uid-1');
    const toggle = usePlannerStore.getState().toggleSession({ sessionId: 's1', ownerUid: 'uid-1' });
    resolveUpdate({});
    await toggle;
    expect(usePlannerStore.getState().sessions[0].pendingSync).toBe(false);

    resolveLoad([{ ...baseSession, done: false }]);
    await loadPromise;

    expect(usePlannerStore.getState().sessions[0].done).toBe(true);
  });

  it('removeSession deletes optimistically and records a durable intent', async () => {
    usePlannerStore.setState({ sessions: [baseSession] });
    deletePlannerSession.mockResolvedValue();

    await usePlannerStore.getState().removeSession({ sessionId: 's1', ownerUid: 'uid-1' });

    expect(deletePlannerSession).toHaveBeenCalledWith('s1');
    expect(addPlannerDeletion).toHaveBeenCalledWith('uid-1', 's1');
    expect(usePlannerStore.getState().sessions).toEqual([]);
  });

  it('removeSession keeps the session deleted when the server delete fails', async () => {
    usePlannerStore.setState({ sessions: [baseSession] });
    deletePlannerSession.mockRejectedValue(new Error('Delete failed.'));

    await usePlannerStore.getState().removeSession({ sessionId: 's1', ownerUid: 'uid-1' });

    expect(usePlannerStore.getState().sessions).toEqual([]);
    expect(addPlannerDeletion).toHaveBeenCalledWith('uid-1', 's1');
  });

  it('load hides a session that has a persisted deletion intent', async () => {
    getPlannerDeletions.mockResolvedValue(['s1']);
    listPlannerSessions.mockResolvedValue([baseSession]);
    deletePlannerSession.mockResolvedValue();

    await usePlannerStore.getState().load('uid-1');
    await new Promise((resolve) => setImmediate(resolve));

    expect(usePlannerStore.getState().sessions).toEqual([]);
    expect(deletePlannerSession).toHaveBeenCalledWith('s1');
    expect(removePlannerDeletion).toHaveBeenCalledWith('uid-1', 's1');
  });

  it('load restores cached sessions that are still waiting to sync', async () => {
    getCachedPlannerSessions.mockResolvedValue([{ ...baseSession, pendingSync: true }]);
    listPlannerSessions.mockResolvedValue([]);
    createPlannerSession.mockResolvedValue({});

    await usePlannerStore.getState().load('uid-1');
    await new Promise((resolve) => setImmediate(resolve));

    expect(usePlannerStore.getState().sessions.map((s) => s.id)).toEqual(['s1']);
    expect(createPlannerSession).toHaveBeenCalled();
  });

  it('a sign-out prevents an older load from restoring the previous account', async () => {
    let resolveOldLoad;
    listPlannerSessions.mockReturnValue(
      new Promise((resolve) => {
        resolveOldLoad = resolve;
      }),
    );

    const oldLoad = usePlannerStore.getState().load('uid-old');
    usePlannerStore.getState().reset();
    resolveOldLoad([{ ...baseSession, ownerUid: 'uid-old' }]);
    await oldLoad;

    expect(usePlannerStore.getState().sessions).toEqual([]);
  });
});

describe('planner selectors', () => {
  const state = {
    sessions: [
      { ...baseSession, id: 's1', done: true, date: todayKey() },
      { ...baseSession, id: 's2', done: false, title: 'DB Normalization', date: todayKey() },
      { ...baseSession, id: 's3', done: false, title: 'DP Drill', date: '2020-01-01' },
    ],
    selectedDate: todayKey(),
    sessionsForDate: (key) => state.sessions.filter((s) => s.date === key),
  };

  it('selectFocus computes percent complete for selected date', () => {
    const f = selectFocus(state);
    expect(f.percent).toBe(50);
    expect(f.total).toBe(2);
    expect(f.done).toBe(1);
    expect(f.percentLabel).toBe('50% Complete');
  });

  it('selectLoad summarizes selected date', () => {
    const l = selectLoad(state);
    expect(l.detail).toContain('2 session(s)');
    expect(l.detail).toContain('1 completed');
    expect(l.detail).toContain('1 remaining');
  });

  it('selectRecommendation guides to next pending session', () => {
    const r = selectRecommendation(state);
    expect(r).toContain('DB Normalization');
  });

  it('selectRecommendation suggests adding when no sessions', () => {
    const empty = { ...state, sessions: [], sessionsForDate: () => [] };
    const r = selectRecommendation(empty);
    expect(r).toContain('No sessions scheduled');
  });

  it('selectRecommendation celebrates when all done', () => {
    const doneSessions = state.sessions.map((s) => ({ ...s, done: true }));
    const allDone = {
      sessions: doneSessions,
      selectedDate: todayKey(),
      sessionsForDate: (key) => doneSessions.filter((s) => s.date === key),
    };
    const r = selectRecommendation(allDone);
    expect(r).toContain('completed all');
  });
});

describe('date helpers', () => {
  it('todayKey returns YYYY-MM-DD', () => {
    expect(todayKey()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('getWeekDays returns 7 days with the anchor active', () => {
    const days = getWeekDays(todayKey());
    expect(days).toHaveLength(7);
    expect(days.find((d) => d.active).key).toBe(todayKey());
  });

  it('formatTimeRange converts 24h to 12h', () => {
    expect(formatTimeRange('09:00', '10:00')).toBe('9:00 AM – 10:00 AM');
    expect(formatTimeRange('', '')).toBe('');
  });
});
