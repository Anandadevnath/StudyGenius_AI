import { create } from 'zustand';

import {
  createPlannerSession,
  listPlannerSessions,
  updatePlannerSession,
  deletePlannerSession,
  makeSessionId,
} from '../services/firebase/planner';

export function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function formatTime24(date) {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function formatTime12(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = ((h + 11) % 12) + 1;
  return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
}

export function formatTimeRange(startTime, endTime) {
  if (!startTime || !endTime) return '';
  return `${formatTime12(startTime)} – ${formatTime12(endTime)}`;
}

export function getWeekDays(anchorKey) {
  const [y, m, d] = anchorKey.split('-').map(Number);
  const anchor = new Date(y, m - 1, d);
  const dayIndex = anchor.getDay(); // 0 = Sun
  const mondayOffset = dayIndex === 0 ? -6 : 1 - dayIndex;
  const monday = new Date(anchor);
  monday.setDate(anchor.getDate() + mondayOffset);

  const days = [];
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  for (let i = 0; i < 7; i++) {
    const day = new Date(monday);
    day.setDate(monday.getDate() + i);
    const key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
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
    const id = session.id ?? makeSessionId();
    const localSession = {
      id,
      sessionId: id,
      ownerUid,
      title: session.title || 'Untitled Session',
      subject: session.subject || '',
      topic: session.topic || '',
      date: session.date || '',
      startTime: session.startTime || '',
      endTime: session.endTime || '',
      done: false,
      remind: Boolean(session.remind),
    };

    set({ sessions: [localSession, ...get().sessions] });

    Promise.resolve(
      createPlannerSession({ ownerUid, session: { ...session, id } }),
    ).catch(() => {
      // Persistence is best-effort; the session stays in local state.
    });

    return localSession;
  },

  /** Toggles done on a session, optimistically, then persists. Rolls back on failure. */
  toggleSession: async ({ sessionId, ownerUid }) => {
    const previous = get().sessions;
    const next = previous.map((s) =>
      s.id === sessionId ? { ...s, done: !s.done } : s,
    );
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
    const next = previous.map((s) =>
      s.id === sessionId ? { ...s, ...updates } : s,
    );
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
}));

export function selectFocus(state) {
  const sessions = state.sessions.filter((s) => s.date === state.selectedDate);
  const total = sessions.length;
  const done = sessions.filter((s) => s.done).length;
  const percent = total ? Math.round((done / total) * 100) : 0;
  const dayName = new Date(state.selectedDate + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'long' }).toUpperCase();
  return { label: `${dayName} FOCUS`, percent, percentLabel: `${percent}% Complete`, total, done };
}

export function selectLoad(state) {
  const sessions = state.sessions.filter((s) => s.date === state.selectedDate);
  const total = sessions.length;
  const done = sessions.filter((s) => s.done).length;
  const remaining = total - done;
  return {
    title: `Study Load • ${new Date(state.selectedDate + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'short' })}`,
    detail: `${total} session(s) · ${done} completed · ${remaining} remaining`,
  };
}

export function selectRecommendation(state) {
  const sessions = state.sessions.filter((s) => s.date === state.selectedDate);
  const total = sessions.length;
  const done = sessions.filter((s) => s.done).length;
  const remaining = total - done;
  const dayLabel = new Date(state.selectedDate + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'long' });

  if (total === 0) {
    return `No sessions scheduled for ${dayLabel}. Tap + to add a study session and keep your streak going.`;
  }
  if (remaining === 0) {
    return `You've completed all ${total} session(s) today — great job! Schedule a spaced-repetition recap for tomorrow to lock it in.`;
  }
  const next = sessions.find((s) => !s.done);
  return `You have ${remaining} session(s) left today — start with "${next.title}" to stay on track.`;
}

export default usePlannerStore;
