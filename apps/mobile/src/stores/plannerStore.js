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
import {
  cancelPlannerReminder,
  reconcilePlannerReminders,
  schedulePlannerReminder,
} from '../services/notifications/studyReminder';

const pad2 = (value) => String(value).padStart(2, '0');

const SESSION_WRITE_TIMEOUT_MS = 6000;
const syncingOwners = new Set();

// Sessions deleted during this session must not be resurrected by a load that
// was already in flight when the deletion happened. The set is rehydrated from
// SQLite on every load, so it also covers deletions made in an earlier run.
const deletedSessionIds = new Set();

// Ignores responses from older loads so switching accounts cannot leak the
// previous account's sessions into the new account's planner.
let plannerLoadRequestId = 0;

/** Loads persisted deletion intents into memory. */
async function hydrateDeletionIntents(ownerUid) {
  const ids =
    (await Promise.resolve()
      .then(() => getPlannerDeletions(ownerUid))
      .catch(() => [])) ?? [];
  for (const sessionId of ids) {
    deletedSessionIds.add(sessionId);
  }
  return ids;
}

/**
 * Retries deletions that were not confirmed yet. An intent is only discarded
 * once a successful remote read no longer returns the session.
 */
async function reconcileDeletions(ownerUid, remoteSessions) {
  const remoteIds = new Set(remoteSessions.map((session) => session.id));
  const ids =
    (await Promise.resolve()
      .then(() => getPlannerDeletions(ownerUid))
      .catch(() => [])) ?? [];

  for (const sessionId of ids) {
    try {
      if (remoteIds.has(sessionId)) {
        await withTimeout(deletePlannerSession(sessionId));
      }
      await removePlannerDeletion(ownerUid, sessionId);
      deletedSessionIds.delete(sessionId);
    } catch (_error) {
      // Still offline (or not permitted): keep hiding it locally and retry on
      // the next load.
    }
  }
}

/** Caches without letting a cache failure break the caller. */
function safeCache(ownerUid, sessions) {
  try {
    Promise.resolve(cachePlannerSessions(ownerUid, sessions)).catch(() => {});
  } catch (_error) {
    // Best effort only.
  }
}

/** Rejects if a Firestore write never acknowledges, so the UI cannot hang. */
function withTimeout(promise, ms = SESSION_WRITE_TIMEOUT_MS) {
  let timer;
  const timeout = new Promise((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error('The save is taking too long.')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/**
 * Keeps local sessions that a remote result may not include yet: sessions
 * waiting to sync, and sessions added after the current load started.
 */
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
        // Prefer a local edit that is still pending or happened after this
        // request started, so a slow refresh cannot undo it.
        if (
          local &&
          (local.pendingSync || (since > 0 && toTimestampMillis(local.updatedAt) >= since))
        ) {
          return local;
        }
        // Cached rows are already local state: keep their pendingSync flag so
        // unsynced work survives a restart. Firestore rows are authoritative
        // and therefore synced.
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
        // Still offline; the next load will retry.
        break;
      }
    }
  } finally {
    syncingOwners.delete(ownerUid);
  }
}

export function formatDateKey(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function todayKey() {
  return formatDateKey(new Date());
}

export function isValidDateKey(key) {
  if (typeof key !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

export function parseDateKey(key) {
  if (!isValidDateKey(key)) return null;
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function addDaysToKey(key, days) {
  const date = parseDateKey(key);
  if (!date) return key;
  date.setDate(date.getDate() + days);
  return formatDateKey(date);
}

export function formatDateLong(key) {
  const date = parseDateKey(key);
  if (!date) return key;
  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDateShort(key) {
  const date = parseDateKey(key);
  if (!date) return key;
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatTime24(date) {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function formatTime12(hhmm) {
  if (!hhmm) return '';
  const [rawHours, rawMinutes] = String(hhmm).split(':');
  const hours = Number(rawHours);
  const minutes = Number(rawMinutes);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return hhmm;
  const ampm = hours >= 12 ? 'PM' : 'AM';
  const h12 = ((hours + 11) % 12) + 1;
  return `${h12}:${pad2(minutes)} ${ampm}`;
}

export function formatTimeRange(startTime, endTime) {
  if (!startTime || !endTime) return '';
  return `${formatTime12(startTime)} – ${formatTime12(endTime)}`;
}

/** Parses a 12-hour "9:30" input plus an AM/PM period into 24-hour "09:30". */
export function parseTimeInput(value, period = 'AM') {
  const raw = String(value ?? '').trim();
  if (!raw) return { error: 'Time is required.' };
  const match = /^(\d{1,2}):(\d{2})$/.exec(raw);
  if (!match) return { error: 'Use a 12-hour time like 9:30.' };

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 1 || hours > 12) return { error: 'Hour must be between 1 and 12.' };
  if (minutes > 59) return { error: 'Minutes must be between 00 and 59.' };

  const normalizedPeriod = String(period).toUpperCase() === 'PM' ? 'PM' : 'AM';
  let hours24 = hours % 12;
  if (normalizedPeriod === 'PM') hours24 += 12;

  return {
    value: `${pad2(hours24)}:${pad2(minutes)}`,
    period: normalizedPeriod,
  };
}

export function validateTimeRange({ start, startPeriod, end, endPeriod }) {
  const startResult = parseTimeInput(start, startPeriod);
  const endResult = parseTimeInput(end, endPeriod);
  const errors = {
    start: startResult.error ?? null,
    end: endResult.error ?? null,
  };

  if (!errors.start && !errors.end && endResult.value <= startResult.value) {
    errors.end = 'End time must be after the start time.';
  }

  return {
    errors,
    startTime: startResult.value ?? '',
    endTime: endResult.value ?? '',
    isValid: !errors.start && !errors.end,
  };
}

/** Returns a human-readable error when a date cannot be scheduled, or null. */
export function validateDateKey(key, today = todayKey()) {
  const value = String(key ?? '').trim();
  if (!value) return 'Date is required.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return 'Use the YYYY-MM-DD format, e.g. 2026-12-03.';
  }
  if (!isValidDateKey(value)) {
    return "That date doesn't exist. Check the month and day.";
  }
  if (value < today) {
    const todayLabel = formatDateLong(today);
    const currentYear = today.slice(0, 4);
    if (value.slice(0, 4) !== currentYear) {
      return `That date is in the past — it's ${currentYear} now. Pick ${todayLabel} or later.`;
    }
    return `That date is in the past. Today is ${todayLabel}.`;
  }
  return null;
}

export function validateSessionDraft({
  title,
  date,
  start,
  startPeriod = 'AM',
  end,
  endPeriod = 'AM',
  today = todayKey(),
}) {
  const errors = {};

  if (!String(title ?? '').trim()) {
    errors.title = 'Session title is required.';
  }

  const dateError = validateDateKey(date, today);
  if (dateError) errors.date = dateError;

  const time = validateTimeRange({ start, startPeriod, end, endPeriod });
  if (time.errors.start) errors.start = time.errors.start;
  if (time.errors.end) errors.end = time.errors.end;

  return {
    errors,
    isValid: Object.keys(errors).length === 0,
    date: String(date ?? '').trim(),
    startTime: time.startTime,
    endTime: time.endTime,
  };
}

export function sessionDurationMinutes(startTime, endTime) {
  if (!startTime || !endTime) return 0;
  const [startHour, startMinute] = String(startTime).split(':').map(Number);
  const [endHour, endMinute] = String(endTime).split(':').map(Number);
  if ([startHour, startMinute, endHour, endMinute].some((n) => !Number.isInteger(n))) {
    return 0;
  }
  const diff = endHour * 60 + endMinute - (startHour * 60 + startMinute);
  return diff > 0 ? diff : 0;
}

export function formatDuration(minutes) {
  if (!minutes || minutes <= 0) return '0m';
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours && mins) return `${hours}h ${mins}m`;
  if (hours) return `${hours}h`;
  return `${mins}m`;
}

export function getWeekDays(anchorKey) {
  const anchor = parseDateKey(anchorKey) ?? new Date();
  const dayIndex = anchor.getDay(); // 0 = Sun
  const mondayOffset = dayIndex === 0 ? -6 : 1 - dayIndex;
  const monday = new Date(anchor);
  monday.setDate(anchor.getDate() + mondayOffset);

  const days = [];
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  for (let i = 0; i < 7; i += 1) {
    const day = new Date(monday);
    day.setDate(monday.getDate() + i);
    const key = formatDateKey(day);
    days.push({
      key,
      day: dayNames[day.getDay()],
      date: day.getDate(),
      active: key === anchorKey,
    });
  }
  return days;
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
      // Deletions live in SQLite so a stale Firestore copy can never bring a
      // removed session back, even after a restart or a new sign-in.
      await hydrateDeletionIntents(ownerUid);
      if (requestId !== plannerLoadRequestId) return;

      // Show cached sessions first so the planner works offline.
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
      // Retry unconfirmed deletes in the background; the list above is already
      // filtered by the in-memory intents.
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

  /** Saves locally first, then syncs to Firestore in the background. */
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
    // Re-using an id (e.g. re-adding after a delete) cancels the old intent.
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

    // Sync in the background so saving never blocks on the network. The session
    // is already safe in local state/cache and retries on the next load.
    withTimeout(createPlannerSession({ ownerUid, session: { ...session, id, title, date } }))
      .then(() => markSessionSynced(ownerUid, id, set, get))
      .catch(() => {});

    return localSession;
  },

  /** Toggles done locally, then syncs. Failed writes stay pending for retry. */
  toggleSession: async ({ sessionId, ownerUid }) => {
    const previous = get().sessions;
    const session = previous.find((s) => s.id === sessionId);
    if (!session) return;

    const done = !session.done;
    const updatedAt = new Date().toISOString();
    const next = previous.map((s) =>
      s.id === sessionId ? { ...s, done, updatedAt, pendingSync: true } : s,
    );
    // Update the UI first; reminder scheduling (and its permission prompt)
    // must never hold up the tap.
    set({ sessions: next });
    safeCache(ownerUid, next);
    if (done) {
      cancelPlannerReminder({ ownerUid, sessionId }).catch(() => {});
    } else if (session.remind) {
      Promise.resolve(
        schedulePlannerReminder({ ...session, done: false }, { requestPermission: true }),
      ).catch(() => {});
    }

    // A pending session will include this state when its create is retried.
    if (session.pendingSync) return { ...session, done, pendingSync: true };

    try {
      await withTimeout(updatePlannerSession({ sessionId, ownerUid, updates: { done } }));
      markSessionSynced(ownerUid, sessionId, set, get);
      return { ...session, done, pendingSync: false };
    } catch (_error) {
      // The completion is already saved locally; retry it on the next load.
      return { ...session, done, pendingSync: true };
    }
  },

  /** Updates a session locally, then syncs. Failed writes stay pending for retry. */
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
        // Reminder could not be set (e.g. permission denied): undo the change.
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

  /**
   * Deletes a session optimistically and records a durable deletion intent.
   * A failed network delete no longer restores the session: it stays hidden
   * locally and is retried on the next load.
   */
  removeSession: async ({ sessionId, ownerUid }) => {
    const previous = get().sessions;
    const session = previous.find((s) => s.id === sessionId);
    if (session) await cancelPlannerReminder({ ownerUid, sessionId }).catch(() => {});
    deletedSessionIds.add(sessionId);
    const remaining = previous.filter((s) => s.id !== sessionId);
    set({ sessions: remaining });
    safeCache(ownerUid, remaining);

    // Persist the intent before touching the network so a restart cannot
    // resurrect the session from a stale Firestore copy.
    try {
      await addPlannerDeletion(ownerUid, sessionId);
    } catch (_error) {
      // Cache is best-effort; still try the remote delete below.
    }

    // A pending session may still have an in-flight create. Keep the intent
    // and let the next load delete the document once that create settles.
    if (session?.pendingSync) return;

    try {
      await withTimeout(deletePlannerSession(sessionId));
      // The intent is deliberately kept until a later successful remote read
      // proves the document is gone; Firestore can acknowledge writes before
      // the backend applies them.
    } catch (_error) {
      // Stay deleted locally and retry on the next load.
    }
  },

  clearError: () => set({ error: null }),

  /** Clears sessions from memory when the user signs out. */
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
    total,
    done,
  };
}

export function selectLoad(state) {
  const { total, done, remaining, durationLabel } = selectDayStats(state);
  const day = (parseDateKey(state.selectedDate) ?? new Date()).toLocaleDateString(undefined, {
    weekday: 'short',
  });
  const durationPart = durationLabel !== '0m' ? ` · ${durationLabel} planned` : '';
  return {
    title: `Study Load • ${day}`,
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
