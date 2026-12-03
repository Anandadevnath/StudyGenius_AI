import { useCallback, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../src/components/Text';
import { Card } from '../../src/components/Card';
import { Badge } from '../../src/components/Badge';
import { Button } from '../../src/components/Button';
import { Screen } from '../../src/components/Screen';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { StatTile } from '../../src/features/progress/StatTile';
import { WeeklyChart } from '../../src/features/progress/WeeklyChart';
import { MasteryRow } from '../../src/features/progress/MasteryRow';
import { QuizHistory } from '../../src/features/progress/QuizHistory';
import { buildProgressData } from '../../src/features/progress/progressUtils';
import { useTheme } from '../../src/theme/ThemeProvider';
import { useAuthStore } from '../../src/stores/authStore';
import { useNotesStore } from '../../src/stores/notesStore';
import { usePlannerStore } from '../../src/stores/plannerStore';
import { loadQuizAttempts } from '../../src/services/quizAttempts';

const STAT_ROUTES = {
  time: '/(tabs)/planner',
  sessions: '/(tabs)/planner',
  materials: '/(tabs)/library',
  streak: '/(tabs)/planner',
};

const REFRESH_TIMEOUT_MS = 8000;

/** Lets pull-to-refresh stop even if a network request never settles. */
function withRefreshDeadline(promise) {
  let timer;
  const deadline = new Promise((resolve) => {
    timer = setTimeout(resolve, REFRESH_TIMEOUT_MS);
  });
  return Promise.race([promise, deadline]).finally(() => clearTimeout(timer));
}

function displayNameFor(user) {
  const name = user?.displayName?.trim();
  if (name) return name;
  const email = user?.email?.trim();
  if (email) {
    return email
      .split('@')[0]
      .split(/[._-]+/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');
  }
  return 'Student';
}

export default function ProgressScreen() {
  const theme = useTheme();
  const { colors } = theme;
  const router = useRouter();
  const { user } = useAuthStore();
  const [refreshing, setRefreshing] = useState(false);
  const [quizAttempts, setQuizAttempts] = useState([]);
  const [quizAttemptsLoading, setQuizAttemptsLoading] = useState(false);

  const notes = useNotesStore((state) => state.notes);
  const loadNotes = useNotesStore((state) => state.load);
  const notesHasMore = useNotesStore((state) => state.hasMore);
  const notesLoadError = useNotesStore((state) => state.loadError);
  const sessions = usePlannerStore((state) => state.sessions);
  const loadPlanner = usePlannerStore((state) => state.load);
  const plannerError = usePlannerStore((state) => state.error);

  const ownerUid = user?.uid;
  const data = useMemo(
    () => buildProgressData({ sessions, notes, notesHasMore }),
    [sessions, notes, notesHasMore],
  );

  const refresh = useCallback(async () => {
    if (!ownerUid) return;
    setQuizAttemptsLoading(true);
    const attemptsPromise = loadQuizAttempts(ownerUid)
      .then(setQuizAttempts)
      .catch(() => {})
      .finally(() => setQuizAttemptsLoading(false));
    await withRefreshDeadline(Promise.all([
      loadNotes(ownerUid),
      loadPlanner(ownerUid),
      attemptsPromise,
    ])).catch(() => {});
  }, [ownerUid, loadNotes, loadPlanner]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  }, [refresh]);

  const hasLoadError = Boolean(notesLoadError || plannerError);
  const syncLabel = hasLoadError
    ? 'Saved data'
    : data.pendingSync > 0
      ? `${data.pendingSync} syncing`
      : 'All synced';
  const syncTone = hasLoadError || data.pendingSync > 0 ? 'warning' : 'success';
  const syncColor = hasLoadError || data.pendingSync > 0 ? colors.warning : colors.success;
  const syncIcon = hasLoadError
    ? 'cloud-offline-outline'
    : data.pendingSync > 0
      ? 'cloud-upload-outline'
      : 'cloud-done-outline';
  const displayName = displayNameFor(user);

  return (
    <Screen edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        <ScreenHeader title="Progress" />

        <Card style={styles.profileCard}>
          <View style={styles.profileRow}>
            <View style={[styles.badge, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="person" size={18} color={colors.primary} />
            </View>
            <View style={styles.flex}>
              <Text variant="title" color={colors.textHeading} numberOfLines={1}>
                {displayName}
              </Text>
              <Text variant="bodySm" color={colors.textMuted} numberOfLines={1}>
                {user?.email || 'Signed in to StudyGenius'}
              </Text>
            </View>
            <Badge label={syncLabel} tone={syncTone} />
          </View>

          <View style={[styles.snapshot, { backgroundColor: colors.surfaceAlt }]}>
            <View style={styles.snapshotLeft}>
              <Ionicons name={syncIcon} size={16} color={syncColor} />
              <Text variant="labelSm" color={colors.textBody}>
                Your activity
              </Text>
            </View>
            <Text variant="labelSm" color={colors.textMuted}>
              {sessions.length} session{sessions.length === 1 ? '' : 's'} · {notes.length} material
              {notes.length === 1 ? '' : 's'}
            </Text>
          </View>
        </Card>

        {hasLoadError ? (
          <Card style={[styles.notice, { backgroundColor: colors.warningSoft }]}>
            <Ionicons name="cloud-offline-outline" size={18} color={colors.warning} />
            <View style={styles.flex}>
              <Text variant="title" color={colors.textHeading}>
                Showing saved data
              </Text>
              <Text variant="bodySm" color={colors.textMuted}>
                Some progress could not refresh. Pull down or retry.
              </Text>
            </View>
            <Button label="Retry" variant="ghost" size="sm" fullWidth={false} onPress={onRefresh} />
          </Card>
        ) : null}

        <View style={styles.statsGrid}>
          {data.stats.map((stat) => (
            <StatTile
              key={stat.key}
              stat={stat}
              onPress={() => router.push(STAT_ROUTES[stat.key] ?? '/(tabs)/planner')}
            />
          ))}
        </View>

        <QuizHistory attempts={quizAttempts} loading={quizAttemptsLoading} onRetry={onRefresh} />

        <WeeklyChart data={data.weekly} />

        <Card style={styles.mastery}>
          <View style={styles.masteryHead}>
            <View style={styles.flex}>
              <Text variant="headlineSm" color={colors.textHeading}>
                Subject progress
              </Text>
              <Text variant="labelSm" color={colors.textMuted}>
                Completed sessions grouped by subject
              </Text>
            </View>
            <Ionicons name="stats-chart" size={18} color={colors.primary} />
          </View>

          {data.subjects.length > 0 ? (
            <View style={styles.masteryList}>
              {data.subjects.map((item) => (
                <MasteryRow key={item.subject} item={item} />
              ))}
            </View>
          ) : (
            <View style={styles.empty}>
              <Ionicons name="bar-chart-outline" size={24} color={colors.textMuted} />
              <Text variant="bodySm" color={colors.textMuted} style={styles.emptyText}>
                Add planner sessions with a subject to see completion here.
              </Text>
            </View>
          )}

          <Button
            label="Open planner"
            variant="secondary"
            icon="calendar-outline"
            size="sm"
            onPress={() => router.push('/(tabs)/planner')}
          />
        </Card>

        {data.totalSessions === 0 && data.studyMinutes === 0 ? (
          <View style={styles.emptyHint}>
            <Ionicons name="sparkles-outline" size={16} color={colors.textMuted} />
            <Text variant="labelSm" color={colors.textMuted}>
              Your progress starts with your first planned session.
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 24, gap: 16 },
  flex: { flex: 1, gap: 2 },
  profileCard: { gap: 14 },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  badge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  snapshot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    padding: 12,
    borderRadius: 14,
  },
  snapshotLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  mastery: { gap: 12 },
  masteryHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  masteryList: { gap: 16, marginTop: 4 },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 16 },
  emptyText: { textAlign: 'center', maxWidth: 260 },
  emptyHint: { flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'center' },
});
