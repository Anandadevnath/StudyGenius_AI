import { create } from 'zustand';

import {
  createPlannerSession,
  listPlannerSessions,
  updatePlannerSession,
  deletePlannerSession,
  makeSessionId,
} from '../services/firebase/planner';
import {
  cachePlannerSessions,
  getCachedPlannerSessions,
  addPlannerDeletion,
  getPlannerDeletions,
  removePlannerDeletion,
} from '../services/database/cache';
import { toTimestampMillis } from '../utils/datetime';
import { pluralize } from '../utils/format';
import { readDeletionIds } from '../utils/deletionIntents';
import {
  todayKey,
  parseDateKey,
  validateDateKey,
  sessionDurationMinutes,
  formatDuration,
} from '../utils/plannerDates';
import {
  cancelPlannerReminder,
  reconcilePlannerReminders,
  schedulePlannerReminder,
} from '../services/notifications/studyReminder';

const SESSION_WRITE_TIMEOUT_MS = 6000;
const syncingOwners = new Set();

const deletedSessionIds = new Set();

let plannerLoadRequestId = 0;

async function hydrateDeletionIntents(ownerUid) {
  const ids = await readDeletionIds(getPlannerDeletions, ownerUid);
  for (const sessionId of ids) {
    deletedSessionIds.add(sessionId);
  }
  return ids;
}

async function reconcileDeletions(ownerUid, remoteSessions) {
  const remoteIds = new Set(remoteSessions.map((session) => session.id));
  const ids = await readDeletionIds(getPlannerDeletions, ownerUid);

  for (const sessionId of ids) {
    try {
      if (remoteIds.has(sessionId)) {
        await withTimeout(deletePlannerSession(sessionId));
      }
      await removePlannerDeletion(ownerUid, sessionId);
      deletedSessionIds.delete(sessionId);
    } catch (_error) {}
  }
}

function safeCache(ownerUid, sessions) {
  try {
    Promise.resolve(cachePlannerSessions(ownerUid, sessions)).catch(() => {});
  } catch (_error) {}
}

function withTimeout(promise, ms = SESSION_WRITE_TIMEOUT_MS) {
  let timer;
  const timeout = new Promise((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error('The save is taking too long.')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function mergeSessions(sourceSessions, localSessions, since = 0, { fromCache = false } = {}) {
  const sourceIds = new Set(sourceSessions.map((session) => session.id));
  const localById = new Map(localSessions.map((session) => [session.id, session]));
  const localOnly = localSessions.filter(
    (session) =>
      !sourceIds.has(session.id) &&
      !deletedSessionIds.has(session.id) &&
      (session.pendingSync ||
        (since > 0 &&
          (toTimestampMillis(session.createdAt) >= since ||
            toTimestampMillis(session.updatedAt) >= since))),
  );

  return [
    ...localOnly,
    ...sourceSessions
      .filter((session) => !deletedSessionIds.has(session.id))
      .map((session) => {
        const local = localById.get(session.id);
        if (
          local &&
          (local.pendingSync || (since > 0 && toTimestampMillis(local.updatedAt) >= since))
        ) {
          return local;
        }
        return fromCache ? session : { ...session, pendingSync: false };
      }),
  ];
}

function markSessionSynced(ownerUid, sessionId, set, get) {
  const sessions = get().sessions.map((session) =>
    session.id === sessionId ? { ...session, pendingSync: false } : session,
  );
  set({ sessions });
  safeCache(ownerUid, sessions);
}

async function syncPendingSessions(ownerUid, set, get) {
  if (syncingOwners.has(ownerUid)) return;
  syncingOwners.add(ownerUid);
  try {
    const pending = get().sessions.filter((session) => session.pendingSync);
    for (const session of pending) {
      try {
        await withTimeout(createPlannerSession({ ownerUid, session }));
        markSessionSynced(ownerUid, session.id, set, get);
      } catch (_error) {
        break;
      }
    }
  } finally {
    syncingOwners.delete(ownerUid);
  }
}

export const usePlannerStore = create((set, get) => ({
  sessions: [],
  selectedDate: todayKey(),
  status: 'idle',
  error: null,

  load: async (ownerUid) => {
    if (!ownerUid) return;
    const requestId = ++plannerLoadRequestId;
    const startedAt = Date.now();
    set({ status: 'loading', error: null });

    try {
      await hydrateDeletionIntents(ownerUid);
      if (requestId !== plannerLoadRequestId) return;

      const cached = await Promise.resolve(getCachedPlannerSessions(ownerUid)).catch(() => []);
      if (requestId !== plannerLoadRequestId) return;

      if (cached.length > 0) {
        set((state) => ({
          sessions: mergeSessions(cached, state.sessions, startedAt, { fromCache: true }),
        }));
      }

      const remoteSessions = await listPlannerSessions(ownerUid);
      if (requestId !== plannerLoadRequestId) return;

      const merged = mergeSessions(remoteSessions, get().sessions, startedAt);
      set({
        sessions: merged,
        status: 'idle',
        selectedDate: get().selectedDate || todayKey(),
      });
      safeCache(ownerUid, merged);
      reconcilePlannerReminders(ownerUid, merged).catch(() => {});
      reconcileDeletions(ownerUid, remoteSessions).catch(() => {});
      syncPendingSessions(ownerUid, set, get);
    } catch (_error) {
      if (requestId !== plannerLoadRequestId) return;
      set((state) => ({
        status: 'idle',
        error: state.sessions.length
          ? 'Could not refresh sessions. Showing saved copies.'
          : 'Could not load sessions. Check your connection.',
      }));
      reconcilePlannerReminders(ownerUid, get().sessions).catch(() => {});
    }
  },

  selectDate: (key) => set({ selectedDate: key }),

  sessionsForDate: (key) => {
    return get().sessions.filter((s) => s.date === key);
  },

  addSession: async ({ ownerUid, session }) => {
    const title = String(session.title ?? '').trim();
    if (!title) {
      throw new Error('Session title is required.');
    }

    const dateError = validateDateKey(session.date);
    if (dateError) {
      throw new Error(dateError);
    }

    const id = session.id ?? makeSessionId();
    deletedSessionIds.delete(id);
    Promise.resolve(removePlannerDeletion(ownerUid, id)).catch(() => {});
    const date = String(session.date).trim();
    const now = new Date().toISOString();
    const localSession = {
      id,
      sessionId: id,
      ownerUid,
      title,
      subject: session.subject || '',
      topic: session.topic || '',
      date,
      startTime: session.startTime || '',
      endTime: session.endTime || '',
      done: false,
      remind: Boolean(session.remind),
      createdAt: now,
      updatedAt: now,
      pendingSync: true,
    };

    if (localSession.remind) {
      await schedulePlannerReminder(localSession, { requestPermission: true });
    }

    const previous = get().sessions;
    const updated = [localSession, ...previous.filter((s) => s.id !== id)];
    set({ sessions: updated });
    safeCache(ownerUid, updated);

    withTimeout(createPlannerSession({ ownerUid, session: { ...session, id, title, date } }))
      .then(() => markSessionSynced(ownerUid, id, set, get))
      .catch(() => {});

    return localSession;
  },

  toggleSession: async ({ sessionId, ownerUid }) => {
    const previous = get().sessions;
    const session = previous.find((s) => s.id === sessionId);
    if (!session) return;

    const done = !session.done;
    const updatedAt = new Date().toISOString();
    const next = previous.map((s) =>
      s.id === sessionId ? { ...s, done, updatedAt, pendingSync: true } : s,
    );
    set({ sessions: next });
    safeCache(ownerUid, next);
    if (done) {
      cancelPlannerReminder({ ownerUid, sessionId }).catch(() => {});
    } else if (session.remind) {
      Promise.resolve(
        schedulePlannerReminder({ ...session, done: false }, { requestPermission: true }),
      ).catch(() => {});
    }

    if (session.pendingSync) return { ...session, done, pendingSync: true };

    try {
      await withTimeout(updatePlannerSession({ sessionId, ownerUid, updates: { done } }));
      markSessionSynced(ownerUid, sessionId, set, get);
      return { ...session, done, pendingSync: false };
    } catch (_error) {
      return { ...session, done, pendingSync: true };
    }
  },

  updateSession: async ({ sessionId, ownerUid, updates }) => {
    const previous = get().sessions;
    const session = previous.find((s) => s.id === sessionId);
    if (!session) return;

    const nextSession = { ...session, ...updates, ownerUid };
    const changesReminderDetails = ['remind', 'date', 'startTime', 'title', 'done']
      .some((key) => Object.prototype.hasOwnProperty.call(updates, key));

    const next = previous.map((s) =>
      s.id === sessionId
        ? { ...s, ...updates, updatedAt: new Date().toISOString(), pendingSync: true }
        : s,
    );
    set({ sessions: next });
    safeCache(ownerUid, next);

    if (changesReminderDetails) {
      try {
        await schedulePlannerReminder(nextSession, {
          requestPermission: Boolean(updates.remind && !session.remind),
        });
      } catch (error) {
        const reverted = get().sessions.map((s) => (s.id === sessionId ? session : s));
        set({ sessions: reverted });
        safeCache(ownerUid, reverted);
        throw error;
      }
    }

    if (session.pendingSync) return { ...session, ...updates, pendingSync: true };

    try {
      await withTimeout(updatePlannerSession({ sessionId, ownerUid, updates }));
      markSessionSynced(ownerUid, sessionId, set, get);
      return { ...session, ...updates, pendingSync: false };
    } catch (_error) {
      return { ...session, ...updates, pendingSync: true };
    }
  },

  removeSession: async ({ sessionId, ownerUid }) => {
    const previous = get().sessions;
    const session = previous.find((s) => s.id === sessionId);
    if (session) await cancelPlannerReminder({ ownerUid, sessionId }).catch(() => {});
    deletedSessionIds.add(sessionId);
    const remaining = previous.filter((s) => s.id !== sessionId);
    set({ sessions: remaining });
    safeCache(ownerUid, remaining);

    try {
      await addPlannerDeletion(ownerUid, sessionId);
    } catch (_error) {}

    if (session?.pendingSync) return;

    try {
      await withTimeout(deletePlannerSession(sessionId));
    } catch (_error) {}
  },

  clearError: () => set({ error: null }),

  reset: () => {
    plannerLoadRequestId += 1;
    deletedSessionIds.clear();
    set({ sessions: [], selectedDate: todayKey(), status: 'idle', error: null });
  },
}));

export function selectDayStats(state) {
  const sessions = state.sessions
    .filter((s) => s.date === state.selectedDate)
    .sort((a, b) => (a.startTime || '99:99').localeCompare(b.startTime || '99:99'));
  const total = sessions.length;
  const done = sessions.filter((s) => s.done).length;
  const minutes = sessions.reduce(
    (sum, s) => sum + sessionDurationMinutes(s.startTime, s.endTime),
    0,
  );
  return {
    sessions,
    total,
    done,
    remaining: total - done,
    minutes,
    durationLabel: formatDuration(minutes),
  };
}

export function selectFocus(state) {
  const { total, done } = selectDayStats(state);
  const percent = total ? Math.round((done / total) * 100) : 0;
  const dayName = (parseDateKey(state.selectedDate) ?? new Date())
    .toLocaleDateString(undefined, { weekday: 'long' })
    .toUpperCase();
  return {
    label: `${dayName} FOCUS`,
    percent,
    percentLabel: `${percent}% Complete`,
  };
}

export function selectLoad(state) {
  const { total, done, remaining, durationLabel } = selectDayStats(state);
  const durationPart = durationLabel !== '0m' ? ` · ${durationLabel} planned` : '';
  return {
    detail: `${pluralize(total, 'session')} · ${done} completed · ${remaining} remaining${durationPart}`,
  };
}

export function selectRecommendation(state) {
  const { sessions, total, remaining } = selectDayStats(state);
  const dayLabel = (parseDateKey(state.selectedDate) ?? new Date()).toLocaleDateString(undefined, {
    weekday: 'long',
  });

  if (total === 0) {
    return `No sessions scheduled for ${dayLabel}. Tap Add to plan a study session and keep your streak going.`;
  }
  if (remaining === 0) {
    return `You've completed all ${pluralize(total, 'session')} for ${dayLabel}. Great job! Schedule a spaced-repetition recap for tomorrow to lock it in.`;
  }
  const next = sessions.find((s) => !s.done);
  return `You have ${pluralize(remaining, 'session')} left for ${dayLabel}. Start with "${next.title}" to stay on track.`;
}

export default usePlannerStore;
