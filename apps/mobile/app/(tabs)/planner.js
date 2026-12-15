import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../src/components/Text';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { Screen } from '../../src/components/Screen';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { SectionHeader } from '../../src/components/SectionHeader';
import { Badge } from '../../src/components/Badge';
import { ConfirmDialog } from '../../src/components/ConfirmDialog';
import { ProgressBar } from '../../src/components/ProgressBar';
import { WeekStrip } from '../../src/features/planner/WeekStrip';
import { SessionCard } from '../../src/features/planner/SessionCard';
import { AddSessionModal } from '../../src/features/planner/AddSessionModal';
import { FadeInView } from '../../src/components/FadeInView';
import { StatStrip } from '../../src/features/dashboard/StatStrip';
import {
  completedMinutes,
  formatCompactDuration,
  getDayStreak,
} from '../../src/features/progress/progressUtils';
import { StudyPlanGeneratorModal } from '../../src/features/planner/StudyPlanGeneratorModal';
import {
  usePlannerStore,
  selectFocus,
  selectLoad,
  selectRecommendation,
  selectDayStats,
  getWeekDays,
  todayKey,
  addDaysToKey,
  formatDateLong,
  formatTime12,
} from '../../src/stores/plannerStore';
import { useAuthStore } from '../../src/stores/authStore';
import { useTheme } from '../../src/theme/ThemeProvider';
import { useToast } from '../../src/components/Toast';
import { useAutoDismiss } from '../../src/hooks/useAutoDismiss';
import { ensureNotificationPermission } from '../../src/services/notifications/studyReminder';

/** A session is missed when it is not done and its end (or start) time has passed. */
function isOverdue(session, today, nowMinutes) {
  if (session.done || !session.date) return false;
  if (session.date < today) return true;
  if (session.date > today) return false;
  const match = /^(\d{1,2}):(\d{2})$/.exec(session.endTime || session.startTime || '');
  return match ? Number(match[1]) * 60 + Number(match[2]) < nowMinutes : false;
}

export default function PlannerScreen() {
  const theme = useTheme();
  const { colors } = theme;
  const { showToast } = useToast();
  const { user } = useAuthStore();
  const sessions = usePlannerStore((state) => state.sessions);
  const error = usePlannerStore((state) => state.error);
  const status = usePlannerStore((state) => state.status);
  const clearError = usePlannerStore((state) => state.clearError);
  const load = usePlannerStore((state) => state.load);
  const selectDate = usePlannerStore((state) => state.selectDate);
  const selectedDate = usePlannerStore((state) => state.selectedDate);
  const addSession = usePlannerStore((state) => state.addSession);
  const toggleSession = usePlannerStore((state) => state.toggleSession);
  const removeSession = usePlannerStore((state) => state.removeSession);
  const updateSession = usePlannerStore((state) => state.updateSession);

  const ownerUid = user?.uid;

  // Re-check every minute so "today" and missed sessions stay correct when the
  // screen is left open past midnight.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);
  const today = useMemo(() => todayKey(), [now]); // eslint-disable-line react-hooks/exhaustive-deps
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const [refreshing, setRefreshing] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const { focus, loadInfo, recommendation, day } = useMemo(() => {
    const view = { sessions, selectedDate };
    return {
      focus: selectFocus(view),
      loadInfo: selectLoad(view),
      recommendation: selectRecommendation(view),
      day: selectDayStats(view),
    };
  }, [sessions, selectedDate]);

  // "Now" / "Next" line for today's first unfinished session.
  const nextUp = (() => {
    if (selectedDate !== today) return null;
    const toMinutes = (value) => {
      const m = /^(\d{1,2}):(\d{2})$/.exec(value || '');
      return m ? Number(m[1]) * 60 + Number(m[2]) : null;
    };
    for (const session of day.sessions) {
      if (session.done) continue;
      const startAt = toMinutes(session.startTime);
      const endAt = toMinutes(session.endTime);
      if (startAt == null || endAt == null || endAt <= nowMinutes) continue;
      if (startAt <= nowMinutes) return { title: session.title, label: 'In progress' };
      const wait = startAt - nowMinutes;
      const hours = Math.floor(wait / 60);
      const mins = wait % 60;
      return {
        title: session.title,
        label: `Next in ${hours ? `${hours}h ` : ''}${mins}m · ${formatTime12(session.startTime)}`,
      };
    }
    return null;
  })();

  const week = getWeekDays(selectedDate);

  const sessionCounts = useMemo(
    () =>
      sessions.reduce((counts, session) => {
        if (session.date) {
          counts[session.date] = (counts[session.date] ?? 0) + 1;
        }
        return counts;
      }, {}),
    [sessions],
  );

  const weekStats = useMemo(() => {
    const keys = new Set(week.map((d) => d.key));
    const inWeek = sessions.filter((session) => keys.has(session.date));
    const doneInWeek = inWeek.filter((session) => session.done);
    return {
      done: doneInWeek.length,
      total: inWeek.length,
      minutes: completedMinutes(doneInWeek),
      streak: getDayStreak(sessions, today),
    };
  }, [sessions, week, today]);

  useEffect(() => {
    if (ownerUid) {
      load(ownerUid);
    }
  }, [load, ownerUid]);

  const handleRefresh = useCallback(async () => {
    if (!ownerUid) return;
    setRefreshing(true);
    try {
      await load(ownerUid);
    } finally {
      setRefreshing(false);
    }
  }, [load, ownerUid]);

  // Surface a load failure once, then dismiss it automatically.
  const lastErrorRef = useRef(null);
  useEffect(() => {
    if (!error) {
      lastErrorRef.current = null;
      return undefined;
    }
    if (lastErrorRef.current !== error) {
      lastErrorRef.current = error;
      showToast({ tone: 'error', title: 'Planner unavailable', message: error });
    }
    return undefined;
  }, [error, showToast]);
  useAutoDismiss(error, clearError, 5000);

  const [formVisible, setFormVisible] = useState(false);
  const [editing, setEditing] = useState(null); // session being edited, or null for "add"
  const [planGeneratorVisible, setPlanGeneratorVisible] = useState(false);

  const openAddModal = useCallback(() => {
    setEditing(null);
    setFormVisible(true);
  }, []);

  const openEditModal = useCallback((session) => {
    setEditing(session);
    setFormVisible(true);
  }, []);

  const closeForm = useCallback(() => setFormVisible(false), []);

  const handleSubmitSession = useCallback(
    async (draft) => {
      if (!ownerUid) throw new Error('Sign in to save sessions.');
      if (editing) {
        await updateSession({ sessionId: editing.id, ownerUid, updates: draft });
        showToast({ tone: 'success', title: 'Session updated', message: `${draft.title} saved.` });
      } else {
        await addSession({ ownerUid, session: draft });
        showToast({
          tone: 'success',
          title: 'Session added',
          message: `${draft.title} saved for ${formatDateLong(draft.date)}.`,
        });
      }
      // Show the day the session now lives on.
      selectDate(draft.date);
      setFormVisible(false);
    },
    [ownerUid, editing, addSession, updateSession, selectDate, showToast],
  );

  const handleDuplicate = useCallback(
    async (session) => {
      if (!ownerUid) return;
      const date = addDaysToKey(today, 1);
      try {
        await addSession({
          ownerUid,
          session: {
            title: session.title,
            subject: session.subject,
            topic: session.topic,
            date,
            startTime: session.startTime,
            endTime: session.endTime,
            remind: Boolean(session.remind),
          },
        });
        selectDate(date);
        showToast({ tone: 'success', title: 'Copied to tomorrow', message: session.title });
      } catch (err) {
        showToast({ tone: 'error', title: 'Copy failed', message: err?.message || 'Try again.' });
      }
    },
    [ownerUid, today, addSession, selectDate, showToast],
  );

  const handleMoveToTomorrow = useCallback(
    async (session) => {
      if (!ownerUid) return;
      const date = addDaysToKey(today, 1);
      try {
        await updateSession({ sessionId: session.id, ownerUid, updates: { date } });
        selectDate(date);
        showToast({ tone: 'success', title: 'Moved to tomorrow', message: session.title });
      } catch (err) {
        showToast({ tone: 'error', title: 'Move failed', message: err?.message || 'Try again.' });
      }
    },
    [ownerUid, today, updateSession, selectDate, showToast],
  );

  const handleToggleDone = useCallback(
    (sessionId) => {
      if (!ownerUid) return;
      toggleSession({ sessionId, ownerUid }).catch((err) =>
        showToast({
          tone: 'error',
          title: 'Update failed',
          message: err?.message || 'Could not update session.',
        }),
      );
    },
    [ownerUid, toggleSession, showToast],
  );

  const handleDelete = useCallback(
    (sessionId) => {
      if (!ownerUid) return;
      removeSession({ sessionId, ownerUid }).catch((err) =>
        showToast({
          tone: 'error',
          title: 'Delete failed',
          message: err?.message || 'Could not delete session.',
        }),
      );
    },
    [ownerUid, removeSession, showToast],
  );

  const handleToggleRemind = useCallback(
    async (sessionId, current) => {
      if (!ownerUid) return;
      try {
        if (!current) await ensureNotificationPermission();
        await updateSession({ sessionId, ownerUid, updates: { remind: !current } });
      } catch (err) {
        showToast({
          tone: 'error',
          title: 'Reminder not changed',
          message: err?.message || 'Could not update reminder.',
        });
      }
    },
    [ownerUid, updateSession, showToast],
  );

  const handleSaveSuggestedSessions = useCallback(
    async (suggestedSessions) => {
      if (!ownerUid) throw new Error('Sign in to save your study plan.');
      const savedIds = [];
      try {
        for (const session of suggestedSessions) {
          const saved = await addSession({ ownerUid, session });
          savedIds.push(saved.id);
        }
      } catch (err) {
        // All or nothing: remove what was added so no half plan is left behind.
        await Promise.all(
          savedIds.map((sessionId) => removeSession({ sessionId, ownerUid }).catch(() => {})),
        );
        throw err;
      }
      const firstDate = suggestedSessions
        .map((session) => session.date)
        .filter(Boolean)
        .sort()[0];
      if (firstDate) selectDate(firstDate);
      showToast({
        tone: 'success',
        title: 'Study plan saved',
        message: `${suggestedSessions.length} editable sessions were added to your planner.`,
      });
    },
    [ownerUid, addSession, removeSession, selectDate, showToast],
  );

  const handleSelectDay = useCallback(
    (key) => {
      selectDate(key);
    },
    [selectDate],
  );

  const handleChangeWeek = useCallback(
    (direction) => {
      const next = addDaysToKey(selectedDate, direction * 7);
      selectDate(next);
    },
    [selectedDate, selectDate],
  );

  const handleSelectToday = useCallback(() => {
    selectDate(today);
  }, [selectDate, today]);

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
        <ScreenHeader title="Study Planner" />

        <FadeInView delay={40}>
          <WeekStrip
            days={week}
            activeKey={selectedDate}
            todayKey={today}
            sessionCounts={sessionCounts}
            onSelectDay={handleSelectDay}
            onSelectToday={handleSelectToday}
            onChangeWeek={handleChangeWeek}
          />
        </FadeInView>

        <FadeInView delay={100}>
          <View style={[styles.hero, { backgroundColor: colors.copilotFrom }]}>
            <View style={styles.heroHead}>
              <View style={styles.heroEyebrow}>
                <Ionicons name="sparkles" size={14} color="rgba(255,255,255,0.85)" />
                <Text variant="labelSm" color="rgba(255,255,255,0.85)" style={styles.uppercase}>
                  {focus.label}
                </Text>
              </View>
              {day.total > 0 ? <Badge label={focus.percentLabel} tone="glass" /> : null}
            </View>

            <Text variant="headlineMd" color="#FFFFFF" style={styles.heroTitle}>
              {day.total === 0
                ? 'A clear day to plan'
                : day.remaining === 0
                  ? 'All sessions complete'
                  : `${day.remaining} session${day.remaining === 1 ? '' : 's'} left`}
            </Text>
            <Text variant="bodySm" color="rgba(255,255,255,0.82)">
              {day.total === 0 ? 'Add a session and make this day count.' : loadInfo.detail}
            </Text>
            {nextUp ? (
              <View style={styles.nextUp}>
                <Ionicons name="time-outline" size={14} color="#FFFFFF" />
                <Text variant="labelSm" color="#FFFFFF" numberOfLines={1} style={styles.flex}>
                  {`${nextUp.label} · ${nextUp.title}`}
                </Text>
              </View>
            ) : null}

            <ProgressBar
              progress={focus.percent / 100}
              color={colors.aiAccent}
              trackColor="rgba(255,255,255,0.22)"
              height={7}
              style={styles.heroProgress}
            />

            <View style={styles.heroStats}>
              <View style={styles.heroStat}>
                <Text variant="labelXs" color="rgba(255,255,255,0.68)" style={styles.uppercase}>
                  Planned
                </Text>
                <Text variant="title" color="#FFFFFF">
                  {day.total}
                </Text>
              </View>
              <View style={[styles.heroDivider, { backgroundColor: 'rgba(255,255,255,0.2)' }]} />
              <View style={styles.heroStat}>
                <Text variant="labelXs" color="rgba(255,255,255,0.68)" style={styles.uppercase}>
                  Done
                </Text>
                <Text variant="title" color="#FFFFFF">
                  {day.done}
                </Text>
              </View>
              <View style={[styles.heroDivider, { backgroundColor: 'rgba(255,255,255,0.2)' }]} />
              <View style={styles.heroStat}>
                <Text variant="labelXs" color="rgba(255,255,255,0.68)" style={styles.uppercase}>
                  Study time
                </Text>
                <Text variant="title" color="#FFFFFF">
                  {day.durationLabel}
                </Text>
              </View>
            </View>
          </View>
        </FadeInView>

        <FadeInView delay={160}>
          <StatStrip
            stats={[
              {
                key: 'week-done',
                icon: 'checkmark-done-outline',
                label: 'Done this week',
                value: `${weekStats.done}/${weekStats.total}`,
                tone: 'ai',
              },
              {
                key: 'week-time',
                icon: 'time-outline',
                label: 'Studied',
                value: formatCompactDuration(weekStats.minutes),
                tone: 'primary',
              },
              {
                key: 'week-streak',
                icon: 'flame-outline',
                label: 'Day streak',
                value: String(weekStats.streak),
                tone: 'highlight',
              },
            ]}
          />
        </FadeInView>

        <SectionHeader
          icon="calendar-outline"
          eyebrow={formatDateLong(selectedDate)}
          title="Scheduled Sessions"
        />

        {day.sessions.length > 0 ? (
          day.sessions.map((session, index) => (
            <FadeInView key={session.id} delay={Math.min(index, 6) * 60}>
              <SessionCard
                session={session}
                overdue={isOverdue(session, today, nowMinutes)}
                onToggleDone={() => handleToggleDone(session.id)}
                onEdit={() => openEditModal(session)}
                onDuplicate={() => handleDuplicate(session)}
                onMoveToTomorrow={() => handleMoveToTomorrow(session)}
                onDelete={() => setDeleteTarget(session)}
                onToggleRemind={() => handleToggleRemind(session.id, session.remind)}
              />
            </FadeInView>
          ))
        ) : status === 'loading' && sessions.length === 0 ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : (
          <Card padded={false} style={styles.emptyCard}>
            <View style={[styles.emptyIcon, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="calendar-outline" size={34} color={colors.primary} />
            </View>
            <Text variant="title" color={colors.textHeading}>
              Nothing scheduled
            </Text>
            <Text variant="bodySm" color={colors.textMuted} style={styles.emptySub}>
              {formatDateLong(selectedDate)} is open. Add a session to make it count.
            </Text>
            <Button
              label="Add a session"
              icon="add-circle-outline"
              fullWidth={false}
              onPress={openAddModal}
              style={styles.emptyBtn}
            />
          </Card>
        )}

        <Button
          label="Build a Study Plan with AI"
          icon="sparkles"
          variant="secondary"
          onPress={() => setPlanGeneratorVisible(true)}
        />

        <Card style={[styles.rec, { backgroundColor: colors.primarySoft }]}>
          <View style={[styles.recIcon, { backgroundColor: colors.primary }]}>
            <Ionicons name="bulb-outline" size={20} color="#FFFFFF" />
          </View>
          <View style={styles.flex}>
            <Text variant="label" color={colors.primary} style={styles.recLabel}>
              STUDY TIP
            </Text>
            <Text variant="bodySm" color={colors.textBody}>
              {recommendation}
            </Text>
          </View>
        </Card>
      </ScrollView>

      <Pressable
        onPress={openAddModal}
        accessibilityRole="button"
        accessibilityLabel="Add study session"
        style={({ pressed }) => [
          styles.fab,
          { backgroundColor: colors.primary, opacity: pressed ? 0.9 : 1 },
        ]}
      >
        <Ionicons name="add" size={28} color="#FFFFFF" />
      </Pressable>

      <AddSessionModal
        visible={formVisible}
        session={editing}
        defaultDate={selectedDate}
        today={today}
        onClose={closeForm}
        onSubmit={handleSubmitSession}
      />
      <StudyPlanGeneratorModal
        visible={planGeneratorVisible}
        onClose={() => setPlanGeneratorVisible(false)}
        onSave={handleSaveSuggestedSessions}
      />

      <ConfirmDialog
        visible={Boolean(deleteTarget)}
        tone="danger"
        icon="trash"
        title="Delete this session?"
        message={deleteTarget ? `"${deleteTarget.title}" will be removed from your planner.` : ''}
        confirmLabel="Delete"
        cancelLabel="Keep"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          const target = deleteTarget;
          setDeleteTarget(null);
          if (target) handleDelete(target.id);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 80, gap: 16 },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  flex: { flex: 1 },
  uppercase: { letterSpacing: 0.7, textTransform: 'uppercase' },
  hero: { borderRadius: 24, padding: 18, gap: 6, overflow: 'hidden' },
  heroHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  heroEyebrow: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  heroTitle: { marginTop: 6 },
  heroProgress: { marginTop: 10 },
  nextUp: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  heroStats: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 16,
    paddingVertical: 12,
    marginTop: 10,
  },
  heroStat: { flex: 1, alignItems: 'center', gap: 2 },
  heroDivider: { width: 1, height: 30 },
  rec: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  recIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recLabel: { letterSpacing: 0.6, marginBottom: 2 },
  emptyCard: {
    alignItems: 'center',
    gap: 10,
    paddingTop: 28,
    paddingBottom: 28,
    paddingHorizontal: 20,
  },
  emptyIcon: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptySub: { textAlign: 'center', maxWidth: 260 },
  emptyBtn: { marginTop: 4 },
  loadingWrap: { alignItems: 'center', paddingVertical: 40 },
});
