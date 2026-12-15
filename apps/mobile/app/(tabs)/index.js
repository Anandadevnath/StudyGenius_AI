import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  Pressable,
} from 'react-native';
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
import { StatStrip } from '../../src/features/dashboard/StatStrip';
import { TodayPlanCard } from '../../src/features/dashboard/TodayPlanCard';
import { FadeInView } from '../../src/components/FadeInView';
import { RecentQuizCard } from '../../src/features/dashboard/RecentQuizCard';
import { quickActions } from '../../src/features/dashboard/quickActions';
import { getDayStreak } from '../../src/features/progress/progressUtils';
import { todayKey, usePlannerStore } from '../../src/stores/plannerStore';
import { useTheme } from '../../src/theme/ThemeProvider';
import { useAuthStore } from '../../src/stores/authStore';
import { useDisplayName } from '../../src/hooks/useDisplayName';
import { useNotesStore } from '../../src/stores/notesStore';
import { formatBytes, pluralize } from '../../src/utils/format';
import { toDate } from '../../src/utils/datetime';
import { loadQuizAttempts } from '../../src/services/quizAttempts';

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
  const { notes, load: loadNotes, loadStatus } = useNotesStore();
  const sessions = usePlannerStore((state) => state.sessions);
  const loadPlanner = usePlannerStore((state) => state.load);
  const [quizAttemptState, setQuizAttemptState] = useState({ ownerUid: null, attempts: [] });
  const [refreshing, setRefreshing] = useState(false);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const greetingIcon = hour < 12 ? 'sunny-outline' : hour < 18 ? 'partly-sunny-outline' : 'moon-outline';
  const displayName = useDisplayName();
  const firstName = displayName === 'Learner' ? '' : displayName.split(/\s+/)[0];

  const today = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const loadQuizAttempt = useCallback(async () => {
    const uid = user?.uid;
    if (!uid) return;
    try {
      const attempts = await loadQuizAttempts(uid);
      setQuizAttemptState({ ownerUid: uid, attempts });
    } catch (_error) {
      // The card falls back to its empty state.
    }
  }, [user?.uid]);

  useEffect(() => {
    if (user?.uid) {
      loadNotes(user.uid);
      loadPlanner(user.uid);
    }
    loadQuizAttempt();
  }, [user?.uid, loadNotes, loadPlanner, loadQuizAttempt]);

  const handleRefresh = useCallback(async () => {
    if (!user?.uid) return;
    setRefreshing(true);
    try {
      await Promise.all([loadNotes(user.uid), loadPlanner(user.uid), loadQuizAttempt()]);
    } finally {
      setRefreshing(false);
    }
  }, [user?.uid, loadNotes, loadPlanner, loadQuizAttempt]);

  const quizAttempts = quizAttemptState.ownerUid === user?.uid ? quizAttemptState.attempts : [];
  const latestQuizAttempt = quizAttempts[0] ?? null;
  const scored = quizAttempts.filter((a) => Number(a.total) > 0);
  const averageScore = scored.length
    ? Math.round(
        (scored.reduce((sum, a) => sum + Number(a.score || 0) / Number(a.total), 0) / scored.length) *
          100,
      )
    : null;

  const latestNote = notes[0];
  const copilotPrompt = latestNote
    ? `Quiz me on: ${latestNote.title}`
    : 'Upload your first notes to get started';

  // Today's planned study sessions, from the planner (same data as Progress).
  const todaySessions = sessions.filter((session) => session?.date === todayKey());
  const done = todaySessions.filter((session) => session.done).length;
  const goal = todaySessions.length;
  const percent = goal ? done / goal : 0;
  const remaining =
    goal === 0
      ? 'No sessions planned today'
      : done >= goal
        ? 'All sessions done today'
        : `${pluralize(goal - done, 'session')} left`;
  const streakDays = getDayStreak(sessions);

  const materials = notes.slice(0, 5).map((n) => {
    const subtype = String(n.fileType || '').split('/').pop();
    const ext = subtype ? (subtype === 'jpeg' ? 'JPG' : subtype.toUpperCase()) : 'File';
    return {
      id: n.noteId ?? n.id,
      title: n.title || 'Untitled',
      meta: `${ext} • ${formatBytes(n.size)}`,
      tags: [ext],
      badge: n.pendingSync ? 'Syncing' : 'Ready to study',
      badgeTone: n.pendingSync ? 'warning' : 'ai',
      studided: relativeTime(n.createdAt),
      fileType: ext,
    };
  });

  const onQuickAction = useCallback(
    (key) => {
      if (key === 'summary') router.push('/summary');
      else if (key === 'quiz') router.push('/quiz');
      else if (key === 'planner') router.push('/(tabs)/planner');
      else if (key === 'upload') router.push({ pathname: '/(tabs)/library', params: { upload: '1' } });
    },
    [router],
  );

  const handleTryCopilot = useCallback(() => {
    if (latestNote) {
      router.push({
        pathname: '/quiz',
        params: { topic: latestNote.title, noteId: latestNote.noteId ?? latestNote.id },
      });
    } else {
      router.push('/(tabs)/library');
    }
  }, [latestNote, router]);

  const handleAskCopilot = useCallback(() => {
    router.push('/quiz');
  }, [router]);

  const handleOpenMaterial = useCallback(
    (material) => {
      router.push({ pathname: '/quiz', params: { topic: material.title, noteId: material.id } });
    },
    [router],
  );

  return (
    <Screen edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        <ScreenHeader title="Home Dashboard" />

        <View style={styles.greeting}>
          <View style={styles.greetingRow}>
            <Ionicons name={greetingIcon} size={24} color={colors.primary} />
            <Text variant="headlineMd" color={colors.textHeading} numberOfLines={1} style={styles.flex}>
              {firstName ? `${greeting}, ${firstName}` : greeting}
            </Text>
          </View>
          <Text variant="bodySm" color={colors.textMuted}>
            {today}
          </Text>
        </View>

        <FadeInView delay={60}>
          <CopilotCard
            prompt={copilotPrompt}
            onTryPress={handleTryCopilot}
            onAskPress={handleAskCopilot}
          />
        </FadeInView>

        <FadeInView delay={120}>
          <StatStrip
            stats={[
              {
                key: 'notes',
                icon: 'document-text-outline',
                label: notes.length === 1 ? 'Note' : 'Notes',
                value: String(notes.length),
                tone: 'primary',
                onPress: () => router.push('/(tabs)/library'),
              },
              {
                key: 'quizzes',
                icon: 'help-circle-outline',
                label: quizAttempts.length === 1 ? 'Quiz taken' : 'Quizzes taken',
                value: String(quizAttempts.length),
                tone: 'highlight',
                onPress: () => router.push('/(tabs)/progress'),
              },
              {
                key: 'average',
                icon: 'trophy-outline',
                label: 'Avg score',
                value: averageScore == null ? '--' : `${averageScore}%`,
                tone: 'ai',
                onPress: () => router.push('/(tabs)/progress'),
              },
            ]}
          />
        </FadeInView>

        <FadeInView delay={180}>
          <DailyTargetCard
            target={{ percent, done, goal, remaining }}
            streakDays={streakDays}
            onPress={() => router.push('/(tabs)/planner')}
          />
        </FadeInView>

        <FadeInView delay={220} style={styles.group}>
          <SectionHeader title="Today's Plan" icon="today-outline" style={styles.sectionTight} />
          <TodayPlanCard sessions={todaySessions} onPress={() => router.push('/(tabs)/planner')} />
        </FadeInView>

        <FadeInView delay={260}>
          <RecentQuizCard
            attempt={latestQuizAttempt}
            onPress={() => router.push('/(tabs)/progress')}
          />
        </FadeInView>

        <FadeInView delay={300} style={styles.group}>
          <SectionHeader title="Quick Workflows" icon="flash-outline" style={styles.sectionTight} />
          <QuickActions actions={quickActions} onAction={onQuickAction} />
        </FadeInView>

        <Pressable
          style={[
            styles.nextUp,
            { backgroundColor: colors.primarySoft, borderRadius: theme.radii.card },
          ]}
          onPress={handleTryCopilot}
        >
          <View style={[styles.nextUpIcon, { backgroundColor: colors.surface }]}>
            <Ionicons name="sparkles-outline" size={22} color={colors.primary} />
          </View>
          <View style={styles.flex}>
            <Text variant="labelSm" color={colors.primary} style={styles.uppercase}>
              {latestNote ? 'Up next' : 'Get started'}
            </Text>
            <Text variant="title" color={colors.textHeading} numberOfLines={1}>
              {latestNote ? `Quiz yourself on "${latestNote.title}"` : 'Upload your first note'}
            </Text>
            <Text variant="labelSm" color={colors.textMuted} numberOfLines={1}>
              {latestNote
                ? 'Start a quiz from your latest upload'
                : 'Upload a photo of your notes to begin.'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
        </Pressable>

        <SectionHeader
          style={styles.sectionTight}
          title="Recent Materials"
          icon="albums-outline"
          action="View All"
          onPressAction={() => router.push('/(tabs)/library')}
        />
        {materials.length > 0 ? (
          <RecentMaterials materials={materials} onOpen={handleOpenMaterial} />
        ) : loadStatus === 'loading' ? (
          <View style={styles.emptyWrap}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : (
          <View style={styles.emptyWrap}>
            <View style={[styles.emptyIcon, { backgroundColor: colors.surfaceAlt }]}>
              <Ionicons name="document-text-outline" size={40} color={colors.textMuted} />
            </View>
            <Text variant="title" color={colors.textHeading} style={styles.emptyTitle}>
              No materials yet
            </Text>
            <Text variant="body" color={colors.textMuted} style={styles.emptySub}>
              Upload a photo of your notes from the Library to build quizzes and summaries.
            </Text>
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 32, gap: 16 },
  flex: { flex: 1, gap: 2 },
  greeting: { gap: 2 },
  greetingRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionTight: { marginBottom: -4 },
  group: { gap: 16 },
  nextUp: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  nextUpIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uppercase: { letterSpacing: 0.6, textTransform: 'uppercase' },
  emptyWrap: { alignItems: 'center', gap: 12, paddingVertical: 32 },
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
