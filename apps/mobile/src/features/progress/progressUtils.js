import {
  addDaysToKey,
  formatDateShort,
  formatDuration,
  sessionDurationMinutes,
  todayKey,
} from '../../stores/plannerStore';

const DAY_INITIALS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const WEEK_LENGTH = 7;

/** Formats a duration for the compact stat tiles, e.g. 90 → "1.5h". */
export function formatCompactDuration(minutes) {
  const value = Math.max(0, Math.round(Number(minutes) || 0));
  if (value < 60) return `${value}m`;
  const hours = value / 60;
  return `${Number(hours.toFixed(1))}h`;
}

/** Minutes of study from sessions that were actually completed. */
export function completedMinutes(sessions = []) {
  return sessions.reduce(
    (total, session) =>
      session?.done ? total + sessionDurationMinutes(session.startTime, session.endTime) : total,
    0,
  );
}

function completedDateSet(sessions) {
  return new Set(
    sessions
      .filter((session) => session?.done && typeof session.date === 'string' && session.date)
      .map((session) => session.date),
  );
}

/**
 * Counts consecutive completed days ending today (or yesterday, so a streak is
 * not reported as broken before today's session is done).
 */
export function getDayStreak(sessions = [], today = todayKey()) {
  const days = completedDateSet(sessions);
  if (days.size === 0) return 0;

  let cursor = days.has(today) ? today : addDaysToKey(today, -1);
  let streak = 0;
  while (days.has(cursor)) {
    streak += 1;
    cursor = addDaysToKey(cursor, -1);
  }
  return streak;
}

/** Longest run of consecutive completed days in the supplied sessions. */
export function getBestStreak(sessions = []) {
  const days = [...completedDateSet(sessions)].sort();
  let best = 0;
  let run = 0;
  let previous = null;

  for (const day of days) {
    run = previous && addDaysToKey(previous, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }
  return best;
}

/** Builds the last seven days of completed study time for the bar chart. */
export function buildWeeklyChart(sessions = [], today = todayKey()) {
  const streak = getDayStreak(sessions, today);
  const bestStreak = getBestStreak(sessions);
  const entries = Array.from({ length: WEEK_LENGTH }, (_, index) => {
    const date = addDaysToKey(today, index - (WEEK_LENGTH - 1));
    const daySessions = sessions.filter((session) => session?.date === date);
    const completed = daySessions.filter((session) => session.done);
    const dateValue = new Date(`${date}T12:00:00`);

    return {
      date,
      day: DAY_INITIALS[dateValue.getDay()] ?? '',
      minutes: completedMinutes(completed),
      completed: completed.length,
      total: daySessions.length,
    };
  });

  const totalMinutes = entries.reduce((total, entry) => total + entry.minutes, 0);
  const peakMinutes = Math.max(...entries.map((entry) => entry.minutes), 0);
  const completedCount = entries.reduce((total, entry) => total + entry.completed, 0);
  const peakCompleted = Math.max(...entries.map((entry) => entry.completed), 0);
  // Older sessions may not have start/end times. Fall back to completed-session
  // counts so the chart still reflects real activity.
  const usesMinutes = totalMinutes > 0;
  const peak = usesMinutes ? peakMinutes : peakCompleted;

  return {
    title: 'Last 7 days',
    sub: usesMinutes
      ? `${formatDuration(totalMinutes)} completed across ${completedCount} session${
          completedCount === 1 ? '' : 's'
        }`
      : completedCount > 0
        ? `${completedCount} session${completedCount === 1 ? '' : 's'} completed in the last 7 days`
        : 'Complete a planner session to build your study rhythm',
    badge: streak
      ? `${streak}-day streak`
      : bestStreak
        ? `Best: ${bestStreak} days`
        : 'No streak yet',
    totalMinutes,
    completedCount,
    usesMinutes,
    bars: entries.map((entry) => ({
      key: entry.date,
      day: entry.day,
      hours: usesMinutes
        ? formatCompactDuration(entry.minutes)
        : entry.completed > 0
          ? String(entry.completed)
          : '0',
      value: peak > 0 ? (usesMinutes ? entry.minutes : entry.completed) / peak : 0,
      peak: peak > 0 && (usesMinutes ? entry.minutes : entry.completed) === peak,
      detail: `${formatDateShort(entry.date)} · ${entry.completed} completed${
        entry.total > entry.completed ? ` of ${entry.total}` : ''
      } · ${
        entry.minutes > 0
          ? formatDuration(entry.minutes)
          : entry.completed > 0
            ? 'duration not set'
            : '0m'
      }`,
    })),
  };
}

function levelFor(percent) {
  if (percent >= 0.8) return 'On track';
  if (percent >= 0.5) return 'In progress';
  if (percent >= 0.25) return 'Building';
  return 'Getting started';
}

const SUBJECT_ICONS = [
  [/computer|program|software|code|\bcs\b/i, 'code-slash'],
  [/database|data|sql/i, 'server'],
  [/algorithm|math|calculus|algebra|statistic/i, 'calculator'],
  [/physic|chem|biolog|science|medic/i, 'flask'],
  [/history|geograph|social/i, 'earth'],
  [/language|english|literature|writing/i, 'language'],
  [/art|design|music/i, 'color-palette'],
  [/business|econom|finance|account/i, 'briefcase'],
];

export function getSubjectIcon(subject) {
  const match = SUBJECT_ICONS.find(([pattern]) => pattern.test(String(subject ?? '')));
  return match?.[1] ?? 'book';
}

/** Groups planner sessions by subject and measures how many were completed. */
export function buildSubjectProgress(sessions = []) {
  const groups = new Map();

  for (const session of sessions) {
    const subject = String(session?.subject ?? '').trim() || 'General study';
    const group = groups.get(subject) ?? { subject, total: 0, completed: 0, minutes: 0 };
    group.total += 1;
    if (session.done) {
      group.completed += 1;
      group.minutes += sessionDurationMinutes(session.startTime, session.endTime);
    }
    groups.set(subject, group);
  }

  return [...groups.values()]
    .map((group) => {
      const percent = group.total > 0 ? group.completed / group.total : 0;
      return {
        ...group,
        percent,
        level: levelFor(percent),
        icon: getSubjectIcon(group.subject),
      };
    })
    .sort((a, b) => {
      const aGeneral = a.subject === 'General study';
      const bGeneral = b.subject === 'General study';
      if (aGeneral !== bGeneral) return aGeneral ? 1 : -1;
      return b.percent - a.percent || b.total - a.total || a.subject.localeCompare(b.subject);
    });
}

/** Creates every value rendered by the Progress screen from real app data. */
export function buildProgressData({
  sessions = [],
  notes = [],
  notesHasMore = false,
  today = todayKey(),
} = {}) {
  const safeSessions = Array.isArray(sessions) ? sessions : [];
  const safeNotes = Array.isArray(notes) ? notes : [];
  const studyMinutes = completedMinutes(safeSessions);
  const completedSessions = safeSessions.filter((session) => session?.done).length;
  const totalSessions = safeSessions.length;
  const completion = totalSessions > 0 ? completedSessions / totalSessions : 0;
  const weekly = buildWeeklyChart(safeSessions, today);
  const subjects = buildSubjectProgress(safeSessions);
  const pendingSessions = safeSessions.filter((session) => session?.pendingSync).length;
  const pendingNotes = safeNotes.filter((note) => note?.pendingSync).length;
  const weekMinutes = weekly.totalMinutes;
  const streak = getDayStreak(safeSessions, today);
  const bestStreak = getBestStreak(safeSessions);
  const materialsValue = `${safeNotes.length}${notesHasMore ? '+' : ''}`;

  return {
    studyMinutes,
    completedSessions,
    totalSessions,
    completion,
    weekly,
    subjects,
    streak,
    bestStreak,
    pendingSync: pendingSessions + pendingNotes,
    stats: [
      {
        key: 'time',
        label: 'STUDY TIME',
        value: formatCompactDuration(studyMinutes),
        sub:
          weekMinutes > 0
            ? `${formatDuration(weekMinutes)} this week`
            : completedSessions > 0
              ? `${completedSessions} session${completedSessions === 1 ? '' : 's'} completed`
              : 'No completed time yet',
        icon: 'time',
        tone: 'primary',
      },
      {
        key: 'sessions',
        label: 'SESSIONS DONE',
        value: totalSessions > 0 ? `${completedSessions}/${totalSessions}` : '0',
        sub:
          totalSessions > 0
            ? `${Math.round(completion * 100)}% of planned sessions`
            : 'Plan your first session',
        icon: 'checkmark-done',
        tone: 'ai',
      },
      {
        key: 'materials',
        label: 'MATERIALS',
        value: materialsValue,
        sub: pendingNotes
          ? `${pendingNotes} syncing to the cloud`
          : safeNotes.length
            ? notesHasMore
              ? 'More in your library'
              : 'Ready in your library'
            : 'Upload your first note',
        icon: 'document-text',
        tone: 'highlight',
      },
      {
        key: 'streak',
        label: 'DAY STREAK',
        value: String(streak),
        sub:
          bestStreak > 0
            ? `Best: ${bestStreak} day${bestStreak === 1 ? '' : 's'}`
            : 'Start with one session',
        icon: 'flame',
        tone: 'primary',
      },
    ],
  };
}
