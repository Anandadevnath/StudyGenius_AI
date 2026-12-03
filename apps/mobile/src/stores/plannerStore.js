import { create } from 'zustand';

import {
  createPlannerSession,
  listPlannerSessions,
  updatePlannerSession,
  deletePlannerSession,
  makeSessionId,
} from '../services/firebase/planner';

const pad2 = (value) => String(value).padStart(2, '0');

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
    set({ status: 'loading', error: null });
    try {
      const sessions = await listPlannerSessions(ownerUid);
      set({ sessions, status: 'idle', selectedDate: get().selectedDate || todayKey() });
    } catch (error) {
      set({ error: error.message, status: 'idle' });
    }
  },

  selectDate: (key) => set({ selectedDate: key }),

  sessionsForDate: (key) => {
    return get().sessions.filter((s) => s.date === key);
  },

  /** Creates a session, optimistically adds it to local state, then persists
   *  in the background. The UI never blocks on the network write. */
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
    const date = String(session.date).trim();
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
    };

    const previous = get().sessions;
    set({ sessions: [localSession, ...previous] });

    try {
      await createPlannerSession({ ownerUid, session: { ...session, id, title, date } });
    } catch (error) {
      // Roll back so a session that never reached Firestore cannot vanish on
      // the next load. The caller shows the error toast.
      set({ sessions: previous });
      throw error;
    }

    return localSession;
  },

  /** Toggles done on a session, optimistically, then persists. Rolls back on failure. */
  toggleSession: async ({ sessionId, ownerUid }) => {
    const previous = get().sessions;
    const next = previous.map((s) => (s.id === sessionId ? { ...s, done: !s.done } : s));
    set({ sessions: next });
    try {
      const session = previous.find((s) => s.id === sessionId);
      await updatePlannerSession({
        sessionId,
        ownerUid,
        updates: { done: !session.done },
      });
    } catch (error) {
      set({ sessions: previous });
      throw error;
    }
  },

  /** Updates a session's fields. */
  updateSession: async ({ sessionId, ownerUid, updates }) => {
    const previous = get().sessions;
    const next = previous.map((s) => (s.id === sessionId ? { ...s, ...updates } : s));
    set({ sessions: next });
    try {
      await updatePlannerSession({ sessionId, ownerUid, updates });
    } catch (error) {
      set({ sessions: previous });
      throw error;
    }
  },

  /** Deletes a session, optimistically, then persists. Rolls back on failure. */
  removeSession: async ({ sessionId, ownerUid }) => {
    const previous = get().sessions;
    set({ sessions: previous.filter((s) => s.id !== sessionId) });
    try {
      await deletePlannerSession(sessionId);
    } catch (error) {
      set({ sessions: previous });
      throw error;
    }
  },

  clearError: () => set({ error: null }),

  /** Clears sessions from memory when the user signs out. */
  reset: () => set({ sessions: [], selectedDate: todayKey(), status: 'idle', error: null }),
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
    detail: `${total} session(s) · ${done} completed · ${remaining} remaining${durationPart}`,
  };
}

export function selectRecommendation(state) {
  const { sessions, total, remaining } = selectDayStats(state);
  const dayLabel = (parseDateKey(state.selectedDate) ?? new Date()).toLocaleDateString(undefined, {
    weekday: 'long',
  });

  if (total === 0) {
    return `No sessions scheduled for ${dayLabel}. Tap + to add a study session and keep your streak going.`;
  }
  if (remaining === 0) {
    return `You've completed all ${total} session(s) for ${dayLabel} — great job! Schedule a spaced-repetition recap for tomorrow to lock it in.`;
  }
  const next = sessions.find((s) => !s.done);
  return `You have ${remaining} session(s) left for ${dayLabel} — start with "${next.title}" to stay on track.`;
}

export default usePlannerStore;
