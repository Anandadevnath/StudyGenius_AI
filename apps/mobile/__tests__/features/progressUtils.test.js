import {
  buildProgressData,
  buildSubjectProgress,
  buildWeeklyChart,
  completedMinutes,
  formatCompactDuration,
  getBestStreak,
  getDayStreak,
  getSubjectIcon,
} from '../../src/features/progress/progressUtils';

import { addDaysToKey } from '../../src/stores/plannerStore';

const TODAY = '2026-12-03';

const session = (overrides) => ({
  id: overrides.id ?? `s-${Math.random()}`,
  title: 'Study session',
  subject: 'Computer Science',
  date: TODAY,
  startTime: '09:00',
  endTime: '10:00',
  done: false,
  ...overrides,
});

describe('progress utils', () => {
  it('formats compact study durations', () => {
    expect(formatCompactDuration(0)).toBe('0m');
    expect(formatCompactDuration(45)).toBe('45m');
    expect(formatCompactDuration(90)).toBe('1.5h');
    expect(formatCompactDuration(120)).toBe('2h');
  });

  it('counts only completed sessions as study time', () => {
    const sessions = [
      session({ done: true, startTime: '09:00', endTime: '10:30' }),
      session({ done: false, startTime: '11:00', endTime: '12:00' }),
      session({ done: true, startTime: '10:00', endTime: '10:00' }),
    ];

    expect(completedMinutes(sessions)).toBe(90);
  });

  it('calculates the current and best completed-day streaks', () => {
    const sessions = [
      session({ date: '2026-12-03', done: true }),
      session({ date: '2026-12-02', done: true }),
      session({ date: '2026-12-01', done: true }),
      session({ date: '2026-11-30', done: true }),
      session({ date: '2026-11-29', done: false }),
      session({ date: '2026-11-27', done: true }),
    ];

    expect(getDayStreak(sessions, TODAY)).toBe(4);
    expect(getBestStreak(sessions)).toBe(4);
  });

  it('keeps a streak alive when yesterday was completed but today is not yet', () => {
    const sessions = [
      session({ date: '2026-12-02', done: true }),
      session({ date: '2026-12-01', done: true }),
    ];

    expect(getDayStreak(sessions, TODAY)).toBe(2);
  });

  it('builds seven daily bars from completed study time', () => {
    const sessions = [
      session({ date: '2026-12-03', done: true, startTime: '09:00', endTime: '10:30' }),
      session({ date: '2026-12-02', done: true, startTime: '09:00', endTime: '10:00' }),
      session({ date: '2026-12-01', done: true, startTime: '10:00', endTime: '10:30' }),
      session({ date: '2026-11-29', done: false, startTime: '10:00', endTime: '12:00' }),
    ];

    const weekly = buildWeeklyChart(sessions, TODAY);

    expect(weekly.bars).toHaveLength(7);
    expect(weekly.totalMinutes).toBe(180);
    expect(weekly.bars.at(-1)).toMatchObject({ key: TODAY, label: '1.5h', peak: true });
    expect(weekly.bars.at(-1).detail).toContain('1 completed');
  });

  it('charts completed session counts when durations are missing', () => {
    const sessions = [
      session({ date: TODAY, done: true, startTime: '', endTime: '' }),
      session({ date: TODAY, done: true, startTime: '', endTime: '' }),
    ];

    const weekly = buildWeeklyChart(sessions, TODAY);

    expect(weekly.totalMinutes).toBe(0);
    expect(weekly.completedCount).toBe(2);
    expect(weekly.usesMinutes).toBe(false);
    expect(weekly.sub).toContain('2 sessions completed');
    expect(weekly.bars.at(-1)).toMatchObject({ label: '2', value: 1, peak: true });
  });

  it('groups sessions by subject and sorts by completion', () => {
    const sessions = [
      session({ subject: 'Computer Science', done: true }),
      session({ subject: 'Computer Science', done: false }),
      session({ subject: 'Math', done: true }),
      session({ subject: '', done: true }),
    ];

    const subjects = buildSubjectProgress(sessions);

    expect(subjects[0]).toMatchObject({
      subject: 'Math',
      completed: 1,
      total: 1,
      percent: 1,
      level: 'Complete',
    });
    expect(subjects.find((item) => item.subject === 'Computer Science')).toMatchObject({
      completed: 1,
      total: 2,
      percent: 0.5,
      level: 'In progress',
    });
    expect(subjects.some((item) => item.subject === 'General study')).toBe(true);
  });

  it('groups the same subject written in different letter cases', () => {
    const subjects = buildSubjectProgress([
      session({ subject: 'Biology', done: true }),
      session({ subject: 'BIOLOGY', done: false }),
      session({ subject: 'biology', done: true }),
    ]);
    expect(subjects).toHaveLength(1);
    expect(subjects[0]).toMatchObject({ subject: 'Biology', total: 3, completed: 2 });
  });

  it('summarizes quiz attempts for the stat tiles', () => {
    const data = buildProgressData({
      sessions: [],
      notes: [],
      today: TODAY,
      quizAttempts: [
        { score: 3, total: 5, title: 'Cells' },
        { score: 5, total: 5, title: 'Genetics' },
      ],
    });
    expect(data.quizStats.map((stat) => stat.value)).toEqual(['2', '100%']);
    expect(data.quizStats[0].sub).toBe('Average 80%');
    expect(data.quizStats[1].sub).toBe('Genetics');
  });

  it('finds the weakest quiz topic and unlocks achievements', () => {
    const attempts = [
      { score: 2, total: 5, topic: 'Genetics' },
      { score: 5, total: 5, topic: 'Cells' },
      { score: 3, total: 5, topic: 'genetics' },
    ];
    const data = buildProgressData({
      sessions: [session({ date: TODAY, done: true })],
      notes: [],
      today: TODAY,
      quizAttempts: attempts,
    });
    expect(data.weakestTopic).toMatchObject({ topic: 'Genetics', average: 50, count: 2 });
    const unlocked = data.achievements.filter((a) => a.unlocked).map((a) => a.key);
    expect(unlocked).toEqual(['first-session', 'first-quiz', 'perfect']);
    expect(data.weeklyGoal).toMatchObject({ target: 5, done: 1 });
  });

  it('moves the weekly chart back by whole weeks', () => {
    const lastWeek = addDaysToKey(TODAY, -7);
    const data = buildProgressData({
      sessions: [session({ date: lastWeek, done: true })],
      notes: [],
      today: TODAY,
      weekOffset: -1,
    });
    expect(data.weekly.completedCount).toBe(1);
    expect(data.weekly.title).not.toBe('Last 7 days');
  });

  it('picks a useful icon for common subjects', () => {
    expect(getSubjectIcon('Algorithms 302')).toBe('calculator');
    expect(getSubjectIcon('Database Systems')).toBe('server');
    expect(getSubjectIcon('World History')).toBe('earth');
    expect(getSubjectIcon('Something else')).toBe('book');
  });

  it('builds stats and sync counts from real sessions and notes', () => {
    const sessions = [
      session({ date: TODAY, done: true, pendingSync: true }),
      session({ date: TODAY, done: false }),
    ];
    const notes = [{ noteId: 'n1', pendingSync: true }, { noteId: 'n2' }];

    const data = buildProgressData({ sessions, notes, today: TODAY });

    expect(data.studyMinutes).toBe(60);
    expect(data.completedSessions).toBe(1);
    expect(data.totalSessions).toBe(2);
    expect(data.completion).toBe(0.5);
    expect(data.pendingSync).toBe(2);
    expect(data.stats.find((stat) => stat.key === 'sessions')).toMatchObject({
      value: '1/2',
      sub: '50% of planned sessions',
    });
    expect(data.stats.find((stat) => stat.key === 'materials').sub).toContain('1 syncing');

    const paged = buildProgressData({ sessions: [], notes, notesHasMore: true, today: TODAY });
    expect(paged.stats.find((stat) => stat.key === 'materials').value).toBe('2+');
  });

  it('renders honest zero values when there is no activity', () => {
    const data = buildProgressData({ sessions: [], notes: [], today: TODAY });

    expect(data.stats.map((stat) => stat.value)).toEqual(['0m', '0', '0', '0']);
    expect(data.weekly.totalMinutes).toBe(0);
    expect(data.weekly.bars.every((bar) => bar.value === 0)).toBe(true);
    expect(data.subjects).toEqual([]);
  });
});
