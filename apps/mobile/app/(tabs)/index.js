import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../src/components/Text';
import { Screen } from '../../src/components/Screen';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { SectionHeader } from '../../src/components/SectionHeader';
import { CopilotCard } from '../../src/features/dashboard/CopilotCard';
import { DailyTargetCard } from '../../src/features/dashboard/DailyTargetCard';
import { QuickActions } from '../../src/features/dashboard/QuickActions';
import { RecentMaterials } from '../../src/features/dashboard/RecentMaterials';
import { RecentQuizCard } from '../../src/features/dashboard/RecentQuizCard';
import { quickActions } from '../../src/data/mockData';
import { useTheme } from '../../src/theme/ThemeProvider';
import { useAuthStore } from '../../src/stores/authStore';
import { useNotesStore } from '../../src/stores/notesStore';
import { useAiStore } from '../../src/stores/aiStore';
import { formatBytes, pluralize } from '../../src/utils/format';
import { toDate } from '../../src/utils/datetime';
import { loadQuizAttempts } from '../../src/services/quizAttempts';

const GOAL_NOTES = 10;

function computeStreakDays(notes) {
  const now = new Date();
  const start = new Date(now);
  start.setDate(now.getDate() - 7);
  const days = new Set();
  for (const n of notes) {
    const d = toDate(n.createdAt);
    if (!d || d < start) continue;
    days.add(d.toISOString().slice(0, 10));
  }
  return days.size;
}

function relativeTime(ts) {
  const d = toDate(ts);
  if (!d) return 'Just now';
  const now = new Date();
  const diffMs = now - d;
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min${mins === 1 ? '' : 's'} ago`;
  const hours = Math.floor(diffMs / 3600000);
  if (hours < 24) return `${hours} hr${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(diffMs / 86400000);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

export default function HomeScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { colors } = theme;
  const { user } = useAuthStore();
  const { notes, load: loadNotes } = useNotesStore();
  const { loadSummaries } = useAiStore();
  const [quizAttemptState, setQuizAttemptState] = useState({ ownerUid: null, attempt: null });

  const today = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  useEffect(() => {
    if (user?.uid) {
      loadNotes(user.uid);
      loadSummaries(user.uid);
    }
  }, [user?.uid, loadNotes, loadSummaries]);

  useEffect(() => {
    let active = true;
    if (user?.uid) {
      loadQuizAttempts(user.uid)
        .then((attempts) => {
          if (active) setQuizAttemptState({ ownerUid: user.uid, attempt: attempts[0] ?? null });
        })
        .catch(() => {});
    }
    return () => { active = false; };
  }, [user?.uid]);

  const latestQuizAttempt = quizAttemptState.ownerUid === user?.uid ? quizAttemptState.attempt : null;

  const latestNote = notes[0];
  const copilotPrompt = latestNote
    ? `Quiz me on: ${latestNote.title}`
    : 'Upload your first notes to get started';

  const done = Math.min(notes.length, GOAL_NOTES);
  const percent = GOAL_NOTES ? done / GOAL_NOTES : 0;
  const remaining =
    notes.length >= GOAL_NOTES
      ? 'Daily target met'
      : `${pluralize(GOAL_NOTES - notes.length, 'note')} left`;
  const streakDays = computeStreakDays(notes);

  const materials = notes.map((n) => {
    const fileType = n.fileType || '';
    const ext = fileType ? fileType.split('/')[1].toUpperCase() : 'File';
    return {
      id: n.noteId ?? n.id,
      title: n.title || 'Untitled',
      meta: `${ext} • ${formatBytes(n.size)}`,
      tags: [ext],
      badge: 'AI Summary Ready',
      studided: relativeTime(n.createdAt),
      fileType: ext,
    };
  });

  const onQuickAction = useCallback(
    (key) => {
      if (key === 'summary') router.push('/summary');
      else if (key === 'quiz') router.push('/quiz');
      else if (key === 'planner') router.push('/(tabs)/planner');
      else if (key === 'upload') router.push('/(tabs)/library');
    },
    [router],
  );

  const handleTryCopilot = useCallback(() => {
    if (latestNote) {
      router.push({ pathname: '/summary', params: { title: latestNote.title } });
    } else {
      router.push('/(tabs)/library');
    }
  }, [latestNote, router]);

  const handleAskCopilot = useCallback(() => {
    router.push('/quiz');
  }, [router]);

  const handleOpenMaterial = useCallback((material) => {
    router.push({ pathname: '/summary', params: { title: material.title } });
  }, [router]);

  return (
    <Screen edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ScreenHeader title="Home Dashboard" />

        <View style={styles.greeting}>
          <Text variant="headlineMd" color={colors.textHeading}>
            Welcome back
          </Text>
          <Text variant="bodySm" color={colors.textMuted}>
            {today}
          </Text>
        </View>

        <CopilotCard
          prompt={copilotPrompt}
          onTryPress={handleTryCopilot}
          onAskPress={handleAskCopilot}
        />

        <DailyTargetCard
          target={{ percent, done, goal: GOAL_NOTES, remaining }}
          streakDays={streakDays}
        />

        <RecentQuizCard
          attempt={latestQuizAttempt}
          onPress={() => router.push('/(tabs)/progress')}
        />

        <SectionHeader title="Quick Workflows" action="INSTANT ACTIONS" />
        <QuickActions actions={quickActions} onAction={onQuickAction} />

        <Pressable
          style={[
            styles.nextUp,
            { backgroundColor: colors.primarySoft, borderRadius: theme.radii.card },
          ]}
          onPress={() => {
            if (latestNote) {
              router.push({ pathname: '/summary', params: { title: latestNote.title } });
            } else {
              router.push('/(tabs)/library');
            }
          }}
        >
          <View style={styles.nextUpIcon}>
            <Ionicons name="time-outline" size={22} color={colors.primary} />
          </View>
          <View style={styles.flex}>
            <Text variant="labelSm" color={colors.primary} style={styles.uppercase}>
              {latestNote ? 'UP NEXT' : 'GET STARTED'}
            </Text>
            <Text variant="title" color={colors.textHeading}>
              {latestNote ? `Review "${latestNote.title}"` : 'Upload your first note'}
            </Text>
            <Text variant="labelSm" color={colors.textMuted}>
              {latestNote
                ? `Tap to open ${latestNote.title}`
                : 'Upload a PDF, TXT, or image to begin.'}
            </Text>
          </View>
          <View style={[styles.toggleOn, { backgroundColor: colors.primary }]}>
            <View style={styles.toggleKnob} />
          </View>
        </Pressable>

        <SectionHeader
          title="Recent Materials"
          action="View All"
          onPressAction={() => router.push('/(tabs)/library')}
        />
        {materials.length > 0 ? (
          <RecentMaterials materials={materials} onOpen={handleOpenMaterial} />
        ) : (
          <View style={styles.emptyWrap}>
            <View style={[styles.emptyIcon, { backgroundColor: colors.surfaceAlt }]}>
              <Ionicons name="document-text-outline" size={40} color={colors.textMuted} />
            </View>
            <Text variant="title" color={colors.textHeading} style={styles.emptyTitle}>
              No materials yet
            </Text>
            <Text variant="body" color={colors.textMuted} style={styles.emptySub}>
              Upload a PDF, TXT, or image from the Library to build quizzes and summaries.
            </Text>
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 24, gap: 16 },
  flex: { flex: 1, gap: 2 },
  greeting: { gap: 2, marginTop: 4 },
  nextUp: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  nextUpIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  uppercase: { letterSpacing: 0.6, textTransform: 'uppercase' },
  toggleOn: {
    width: 46,
    height: 26,
    borderRadius: 13,
    padding: 3,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  toggleKnob: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#fff' },
  emptyWrap: { alignItems: 'center', gap: 12, paddingVertical: 60 },
  emptyIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { marginTop: 8 },
  emptySub: { textAlign: 'center', paddingHorizontal: 40 },
});
