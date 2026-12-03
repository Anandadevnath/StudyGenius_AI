import {
  createPlannerSession,
  listPlannerSessions,
  updatePlannerSession,
  deletePlannerSession,
} from '../src/services/firebase/planner';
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
  usePlannerStore.setState({
    sessions: [],
    selectedDate: todayKey(),
    status: 'idle',
    error: null,
  });
});

describe('plannerStore', () => {
  it('load sets sessions from Firestore', async () => {
    listPlannerSessions.mockResolvedValue([baseSession]);

    await usePlannerStore.getState().load('uid-1');

    expect(listPlannerSessions).toHaveBeenCalledWith('uid-1');
    expect(usePlannerStore.getState().sessions).toEqual([baseSession]);
    expect(usePlannerStore.getState().status).toBe('idle');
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

  it('addSession rolls back when persistence fails', async () => {
    createPlannerSession.mockRejectedValue(new Error('offline'));

    await expect(
      usePlannerStore.getState().addSession({
        ownerUid: 'uid-1',
        session: {
          title: 'Raft Review',
          date: todayKey(),
          startTime: '09:00',
          endTime: '10:00',
        },
      }),
    ).rejects.toThrow('offline');

    expect(usePlannerStore.getState().sessions).toEqual([]);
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

  it('toggleSession flips done optimistically and rolls back on failure', async () => {
    usePlannerStore.setState({ sessions: [{ ...baseSession, done: false }] });
    updatePlannerSession.mockRejectedValue(new Error('Update failed.'));

    await expect(
      usePlannerStore.getState().toggleSession({ sessionId: 's1', ownerUid: 'uid-1' }),
    ).rejects.toThrow('Update failed.');
    expect(usePlannerStore.getState().sessions[0].done).toBe(false);

    updatePlannerSession.mockResolvedValue({});
    await usePlannerStore.getState().toggleSession({ sessionId: 's1', ownerUid: 'uid-1' });
    expect(updatePlannerSession).toHaveBeenCalledWith({
      sessionId: 's1',
      ownerUid: 'uid-1',
      updates: { done: true },
    });
    expect(usePlannerStore.getState().sessions[0].done).toBe(true);
  });

  it('removeSession removes optimistically and rolls back on failure', async () => {
    usePlannerStore.setState({ sessions: [baseSession] });
    deletePlannerSession.mockRejectedValue(new Error('Delete failed.'));

    await expect(
      usePlannerStore.getState().removeSession({ sessionId: 's1', ownerUid: 'uid-1' }),
    ).rejects.toThrow('Delete failed.');
    expect(usePlannerStore.getState().sessions).toHaveLength(1);

    deletePlannerSession.mockResolvedValue();
    await usePlannerStore.getState().removeSession({ sessionId: 's1', ownerUid: 'uid-1' });
    expect(deletePlannerSession).toHaveBeenCalledWith('s1');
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
