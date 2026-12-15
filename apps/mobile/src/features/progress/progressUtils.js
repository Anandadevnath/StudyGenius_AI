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
export function buildWeeklyChart(sessions = [], today = todayKey(), { current = true } = {}) {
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
  const measure = (entry) => (usesMinutes ? entry.minutes : entry.completed);
  const allEqual = entries.every((entry) => measure(entry) === measure(entries[0]));

  return {
    title: current
      ? 'Last 7 days'
      : `${formatDateShort(addDaysToKey(today, -(WEEK_LENGTH - 1)))} – ${formatDateShort(today)}`,
    sub: usesMinutes
      ? `${formatDuration(totalMinutes)} completed across ${completedCount} session${
          completedCount === 1 ? '' : 's'
        }`
      : completedCount > 0
        ? `${completedCount} session${completedCount === 1 ? '' : 's'} completed in the last 7 days`
        : 'Complete a planner session to build your study rhythm',
    totalMinutes,
    completedCount,
    usesMinutes,
    bars: entries.map((entry) => ({
      key: entry.date,
      day: entry.day,
      label: usesMinutes
        ? formatCompactDuration(entry.minutes)
        : entry.completed > 0
          ? String(entry.completed)
          : '0',
      value: peak > 0 ? (usesMinutes ? entry.minutes : entry.completed) / peak : 0,
      // No "best day" when every day looks the same.
      peak: peak > 0 && !allEqual && (usesMinutes ? entry.minutes : entry.completed) === peak,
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
  if (percent >= 1) return 'Complete';
  if (percent >= 0.5) return 'In progress';
  if (percent > 0) return 'Just started';
  return 'Not started';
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

const isAllCaps = (text) => text.length > 4 && text === text.toUpperCase();

/** Groups planner sessions by subject (ignoring letter case) and measures completion. */
export function buildSubjectProgress(sessions = []) {
  const groups = new Map();

  for (const session of sessions) {
    const spelling = String(session?.subject ?? '').trim() || 'General study';
    const key = spelling.toLocaleLowerCase();
    const group = groups.get(key) ?? { total: 0, completed: 0, minutes: 0, spellings: new Map() };
    group.total += 1;
    group.spellings.set(spelling, (group.spellings.get(spelling) ?? 0) + 1);
    if (session.done) {
      group.completed += 1;
      group.minutes += sessionDurationMinutes(session.startTime, session.endTime);
    }
    groups.set(key, group);
  }

  return [...groups.values()]
    .map(({ spellings, ...group }) => {
      // Show the most-used spelling; prefer one that is not shouting in ALL CAPS.
      const [subject] = [...spellings.entries()].sort(
        (a, b) => b[1] - a[1] || Number(isAllCaps(a[0])) - Number(isAllCaps(b[0])),
      )[0];
      const percent = group.total > 0 ? group.completed / group.total : 0;
      return {
        ...group,
        subject,
        percent,
        level: levelFor(percent),
        icon: getSubjectIcon(subject),
      };
    })
    .sort((a, b) => {
      const aGeneral = a.subject === 'General study';
      const bGeneral = b.subject === 'General study';
      if (aGeneral !== bGeneral) return aGeneral ? 1 : -1;
      return b.percent - a.percent || b.total - a.total || a.subject.localeCompare(b.subject);
    });
}

/** Count, average and best score across saved quiz attempts. */
export function buildQuizStats(attempts = []) {
  const scored = (Array.isArray(attempts) ? attempts : [])
    .map((attempt) => {
      const total = Number(attempt?.total) || 0;
      const score = Number(attempt?.score) || 0;
      return total > 0
        ? { percent: Math.round((score / total) * 100), title: attempt.title || attempt.topic }
        : null;
    })
    .filter(Boolean);
  const count = scored.length;
  const average = count
    ? Math.round(scored.reduce((sum, item) => sum + item.percent, 0) / count)
    : null;
  const best = count
    ? scored.reduce((top, item) => (item.percent > top.percent ? item : top))
    : null;
  return { count, average, best };
}

export const WEEKLY_GOAL_SESSIONS = 5;

/** The topic with the lowest average quiz score, when it is below 80%. */
export function buildWeakestTopic(attempts = []) {
  const groups = new Map();
  for (const attempt of Array.isArray(attempts) ? attempts : []) {
    const topic = String(attempt?.topic || attempt?.title || '').trim();
    const total = Number(attempt?.total) || 0;
    if (!topic || total <= 0) continue;
    const key = topic.toLocaleLowerCase();
    const group = groups.get(key) ?? { topic, sum: 0, count: 0 };
    group.sum += ((Number(attempt.score) || 0) / total) * 100;
    group.count += 1;
    groups.set(key, group);
  }
  const weakest = [...groups.values()]
    .map((group) => ({ ...group, average: Math.round(group.sum / group.count) }))
    .sort((a, b) => a.average - b.average)[0];
  return weakest && weakest.average < 80
    ? { topic: weakest.topic, average: weakest.average, count: weakest.count }
    : null;
}

export function buildAchievements({ completedSessions, bestStreak, quizCount, bestPercent }) {
  return [
    {
      key: 'first-session',
      label: 'First session',
      hint: 'Finish a planned session',
      icon: 'rocket',
      unlocked: completedSessions >= 1,
    },
    {
      key: 'ten-sessions',
      label: '10 sessions',
      hint: 'Finish 10 sessions',
      icon: 'ribbon',
      unlocked: completedSessions >= 10,
    },
    {
      key: 'streak-3',
      label: '3-day streak',
      hint: 'Study 3 days in a row',
      icon: 'flame',
      unlocked: bestStreak >= 3,
    },
    {
      key: 'streak-7',
      label: '7-day streak',
      hint: 'Study 7 days in a row',
      icon: 'bonfire',
      unlocked: bestStreak >= 7,
    },
    {
      key: 'first-quiz',
      label: 'First quiz',
      hint: 'Complete a quiz',
      icon: 'help-circle',
      unlocked: quizCount >= 1,
    },
    {
      key: 'perfect',
      label: 'Perfect score',
      hint: 'Score 100% on a quiz',
      icon: 'star',
      unlocked: bestPercent === 100,
    },
  ];
}

/** Creates every value rendered by the Progress screen from real app data. */
export function buildProgressData({
  sessions = [],
  notes = [],
  notesHasMore = false,
  quizAttempts = [],
  weekOffset = 0,
  today = todayKey(),
} = {}) {
  const safeSessions = Array.isArray(sessions) ? sessions : [];
  const safeNotes = Array.isArray(notes) ? notes : [];
  const studyMinutes = completedMinutes(safeSessions);
  const completedSessions = safeSessions.filter((session) => session?.done).length;
  const totalSessions = safeSessions.length;
  const completion = totalSessions > 0 ? completedSessions / totalSessions : 0;
  // weekOffset 0 is the last 7 days; -1 is the 7 days before that, and so on.
  const thisWeek = buildWeeklyChart(safeSessions, today);
  const weekly =
    weekOffset === 0
      ? thisWeek
      : buildWeeklyChart(safeSessions, addDaysToKey(today, weekOffset * 7), { current: false });
  const subjects = buildSubjectProgress(safeSessions);
  const pendingSessions = safeSessions.filter((session) => session?.pendingSync).length;
  const pendingNotes = safeNotes.filter((note) => note?.pendingSync).length;
  const weekMinutes = thisWeek.totalMinutes;
  const streak = getDayStreak(safeSessions, today);
  const bestStreak = getBestStreak(safeSessions);
  const quiz = buildQuizStats(quizAttempts);
  const materialsValue = `${safeNotes.length}${notesHasMore ? '+' : ''}`;

  return {
    studyMinutes,
    completedSessions,
    totalSessions,
    completion,
    weekly,
    weeklyGoal: {
      target: WEEKLY_GOAL_SESSIONS,
      done: thisWeek.completedCount,
      percent: Math.min(1, thisWeek.completedCount / WEEKLY_GOAL_SESSIONS),
    },
    subjects,
    weakestTopic: buildWeakestTopic(quizAttempts),
    achievements: buildAchievements({
      completedSessions,
      bestStreak,
      quizCount: quiz.count,
      bestPercent: quiz.best?.percent ?? 0,
    }),
    pendingSync: pendingSessions + pendingNotes,
    quizStats: (() => {
      return [
        {
          key: 'quizzes',
          label: 'Quizzes taken',
          value: String(quiz.count),
          sub: quiz.count ? `Average ${quiz.average}%` : 'Take your first quiz',
          icon: 'help-circle',
          tone: 'highlight',
        },
        {
          key: 'best',
          label: 'Best quiz score',
          value: quiz.best ? `${quiz.best.percent}%` : '--',
          sub: quiz.best ? quiz.best.title || 'Your top result' : 'No scores yet',
          icon: 'trophy',
          tone: 'ai',
        },
      ];
    })(),
    stats: [
      {
        key: 'time',
        label: 'Study time',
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
        label: 'Sessions done',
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
        label: 'Materials',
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
        label: 'Day streak',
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
