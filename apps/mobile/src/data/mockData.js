export const dashboard = {
  user: { name: 'StudyGenius Learner', initials: 'SG' },
  copilotPrompt: 'Explain Byzantine Fault Tolerance',
  dailyTarget: {
    percent: 0.75,
    done: '2.5',
    goal: '3.2',
    remaining: '42 mins left to finish dail...',
  },
  streakDays: 5,
  nextUp: {
    title: 'OS Virtual Memory review',
    when: 'Scheduled for 3:00 PM today',
    inLabel: 'IN 45 MINS',
  },
};

export const notes = [
  {
    id: 'lib1',
    title: 'Distributed Systems – Raft & ...',
    course: 'CS 401',
    meta: '14 pages • 2 hrs ago',
    fileType: 'PDF',
    badge: { label: 'AI Summary Ready', tone: 'highlight' },
    actions: [{ label: 'Study', icon: 'book' }],
  },
  {
    id: 'lib2',
    title: 'Relational Schema Normaliza...',
    course: 'CS 330',
    meta: '9 pages • Yesterday',
    fileType: 'DOCX',
    badge: { label: 'Quiz Available (85%)', tone: 'ai' },
    actions: [{ label: 'Retake Quiz', icon: 'help-circle' }],
  },
  {
    id: 'lib3',
    title: 'Dynamic Programming Mem...',
    course: 'CS 302',
    meta: '4 pages • Oct 12',
    fileType: 'TXT',
    badge: { label: 'Processed', tone: 'success' },
    actions: [{ label: 'Synthesize', icon: 'sparkles' }],
  },
  {
    id: 'lib4',
    title: 'Network Layer Routing Proto...',
    course: 'CS 420',
    meta: '28 pages • Oct 9',
    fileType: 'PDF',
    badge: { label: 'AI Summary Ready', tone: 'highlight' },
    actions: [{ label: 'Study', icon: 'book' }],
  },
];
