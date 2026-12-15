import { useCallback, useMemo, useRef, useState } from 'react';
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
import {
  AchievementsCard,
  WeakestTopicCard,
  WeeklyGoalCard,
} from '../../src/features/progress/ProgressCards';
import { FadeInView } from '../../src/components/FadeInView';
import { buildProgressData } from '../../src/features/progress/progressUtils';
import { useTheme } from '../../src/theme/ThemeProvider';
import { useAuthStore } from '../../src/stores/authStore';
import { useNotesStore } from '../../src/stores/notesStore';
import { usePlannerStore } from '../../src/stores/plannerStore';
import { useProfileSettingsStore } from '../../src/stores/profileSettingsStore';
import { loadQuizAttempts } from '../../src/services/quizAttempts';

const STAT_ROUTES = {
  time: '/(tabs)/planner',
  sessions: '/(tabs)/planner',
  materials: '/(tabs)/library',
  streak: '/(tabs)/planner',
  quizzes: '/quiz',
  best: '/quiz',
};

const REFRESH_TIMEOUT_MS = 6000;
// Re-fetching on every tab switch is wasteful; focus refreshes at most this often.
const FOCUS_REFRESH_MS = 60000;
const SUBJECT_PREVIEW = 5;

/** Lets pull-to-refresh stop even if a network request never settles. */
function withRefreshDeadline(promise) {
  let timer;
  const deadline = new Promise((resolve) => {
    timer = setTimeout(resolve, REFRESH_TIMEOUT_MS);
  });
  return Promise.race([promise, deadline]).finally(() => clearTimeout(timer));
}

export default function ProgressScreen() {
  const theme = useTheme();
  const { colors } = theme;
  const router = useRouter();
  const { user } = useAuthStore();
  const [refreshing, setRefreshing] = useState(false);
  const [quizAttempts, setQuizAttempts] = useState([]);
  const [quizAttemptsLoading, setQuizAttemptsLoading] = useState(false);
  const [showAllSubjects, setShowAllSubjects] = useState(false);
  const [weekOffset, setWeekOffset] = useState(0);
  const lastRefreshRef = useRef(0);
  const profileName = useProfileSettingsStore((state) => state.profileName);

  const notes = useNotesStore((state) => state.notes);
  const loadNotes = useNotesStore((state) => state.load);
  const notesHasMore = useNotesStore((state) => state.hasMore);
  const notesLoadError = useNotesStore((state) => state.loadError);
  const notesLoadStatus = useNotesStore((state) => state.loadStatus);
  const sessions = usePlannerStore((state) => state.sessions);
  const loadPlanner = usePlannerStore((state) => state.load);
  const plannerError = usePlannerStore((state) => state.error);

  const ownerUid = user?.uid;
  const data = useMemo(
    () => buildProgressData({ sessions, notes, notesHasMore, quizAttempts, weekOffset }),
    [sessions, notes, notesHasMore, quizAttempts, weekOffset],
  );

  const refresh = useCallback(async () => {
    if (!ownerUid) return;
    lastRefreshRef.current = Date.now();
    setQuizAttemptsLoading(true);
    const attemptsPromise = loadQuizAttempts(ownerUid)
      .then(setQuizAttempts)
      .catch(() => {})
      .finally(() => setQuizAttemptsLoading(false));
    await withRefreshDeadline(
      Promise.all([loadNotes(ownerUid), loadPlanner(ownerUid), attemptsPromise]),
    ).catch(() => {});
  }, [ownerUid, loadNotes, loadPlanner]);

  useFocusEffect(
    useCallback(() => {
      if (Date.now() - lastRefreshRef.current > FOCUS_REFRESH_MS) refresh();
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
  const syncing = data.pendingSync > 0;
  const displayName = profileName.trim() || user?.displayName?.trim() || 'Learner';
  const isEmpty =
    sessions.length === 0 &&
    notes.length === 0 &&
    quizAttempts.length === 0 &&
    !quizAttemptsLoading &&
    notesLoadStatus !== 'loading';
  const visibleSubjects = showAllSubjects ? data.subjects : data.subjects.slice(0, SUBJECT_PREVIEW);

  const practiceAttempt = useCallback(
    (attempt) => {
      const topic = attempt.topic || attempt.title;
      router.push(topic ? { pathname: '/quiz', params: { topic } } : '/quiz');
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
            {hasLoadError ? null : (
              <Badge
                label={syncing ? `${data.pendingSync} syncing` : 'All synced'}
                tone={syncing ? 'warning' : 'success'}
              />
            )}
          </View>

          <View style={[styles.snapshot, { backgroundColor: colors.surfaceAlt }]}>
            <Text variant="labelSm" color={colors.textBody}>
              Your activity
            </Text>
            <Text variant="labelSm" color={colors.textMuted}>
              {sessions.length} session{sessions.length === 1 ? '' : 's'} · {notes.length} material
              {notes.length === 1 ? '' : 's'} · {quizAttempts.length} quiz
              {quizAttempts.length === 1 ? '' : 'zes'}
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

        {isEmpty ? (
          <Card style={styles.onboarding}>
            <View style={[styles.onboardIcon, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="sparkles" size={26} color={colors.primary} />
            </View>
            <Text variant="headlineSm" color={colors.textHeading} style={styles.centerText}>
              Your progress starts here
            </Text>
            <Text variant="bodySm" color={colors.textMuted} style={styles.centerText}>
              Plan a study session or take a quiz and your stats, streak and charts will appear.
            </Text>
            <Button
              label="Plan a session"
              icon="calendar-outline"
              onPress={() => router.push('/(tabs)/planner')}
            />
            <Button
              label="Take a quiz"
              icon="help-circle-outline"
              variant="secondary"
              onPress={() => router.push('/quiz')}
            />
          </Card>
        ) : (
          <>
            <FadeInView delay={40}>
              <WeeklyGoalCard goal={data.weeklyGoal} />
            </FadeInView>

            <FadeInView delay={90}>
              <View style={styles.statsGrid}>
                {[...data.stats, ...data.quizStats].map((stat) => (
                  <StatTile
                    key={stat.key}
                    stat={stat}
                    onPress={() => router.push(STAT_ROUTES[stat.key])}
                  />
                ))}
              </View>
            </FadeInView>

            {data.weakestTopic ? (
              <FadeInView delay={130}>
                <WeakestTopicCard
                  weakest={data.weakestTopic}
                  onPractice={() =>
                    router.push({ pathname: '/quiz', params: { topic: data.weakestTopic.topic } })
                  }
                />
              </FadeInView>
            ) : null}

            <FadeInView delay={170}>
              <QuizHistory
                attempts={quizAttempts}
                loading={quizAttemptsLoading}
                onOpenAttempt={practiceAttempt}
              />
            </FadeInView>

            <FadeInView delay={210}>
              <WeeklyChart
                data={data.weekly}
                canNext={weekOffset < 0}
                onPrev={() => setWeekOffset((value) => value - 1)}
                onNext={() => setWeekOffset((value) => Math.min(0, value + 1))}
              />
            </FadeInView>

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
                  {visibleSubjects.map((item) => (
                    <MasteryRow key={item.subject} item={item} />
                  ))}
                  {data.subjects.length > SUBJECT_PREVIEW ? (
                    <Button
                      label={
                        showAllSubjects ? 'Show fewer' : `Show all ${data.subjects.length} subjects`
                      }
                      variant="ghost"
                      size="sm"
                      onPress={() => setShowAllSubjects((value) => !value)}
                    />
                  ) : null}
                </View>
              ) : (
                <View style={styles.empty}>
                  <Ionicons name="bar-chart-outline" size={24} color={colors.textMuted} />
                  <Text variant="bodySm" color={colors.textMuted} style={styles.emptyText}>
                    Add planner sessions with a subject to see completion here.
                  </Text>
                </View>
              )}
            </Card>

            <FadeInView delay={290}>
              <AchievementsCard achievements={data.achievements} />
            </FadeInView>
          </>
        )}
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
  onboarding: { alignItems: 'stretch', gap: 12, paddingVertical: 24 },
  onboardIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  centerText: { textAlign: 'center' },
});
