import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../src/components/Text';
import { Input } from '../../src/components/Input';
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
import { PickerField } from '../../src/features/planner/PickerField';
import DateTimePicker from '@react-native-community/datetimepicker';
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
  formatDateKey,
  isValidDateKey,
  parseTimeInput,
  validateSessionDraft,
} from '../../src/stores/plannerStore';
import { useAuthStore } from '../../src/stores/authStore';
import { useTheme } from '../../src/theme/ThemeProvider';
import { useToast } from '../../src/components/Toast';
import { useAutoDismiss } from '../../src/hooks/useAutoDismiss';
import { ensureNotificationPermission } from '../../src/services/notifications/studyReminder';

const pad2 = (n) => String(n).padStart(2, '0');

/** Date picked in the time dialog -> the 12-hour text + period the form stores. */
function toTimeFields(date) {
  const hours = date.getHours();
  return {
    text: `${((hours + 11) % 12) + 1}:${pad2(date.getMinutes())}`,
    period: hours >= 12 ? 'PM' : 'AM',
  };
}

/** Form text + period -> a Date for the picker's starting value. */
function fromTimeFields(text, period, fallbackHour) {
  const date = new Date();
  const parsed = parseTimeInput(text, period);
  if (parsed.value) {
    const [h, m] = parsed.value.split(':').map(Number);
    date.setHours(h, m, 0, 0);
  } else {
    date.setHours(fallbackHour, 0, 0, 0);
  }
  return date;
}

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

  const focus = selectFocus({ sessions, selectedDate });
  const loadInfo = selectLoad({ sessions, selectedDate });
  const recommendation = selectRecommendation({ sessions, selectedDate });
  const day = selectDayStats({ sessions, selectedDate });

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

  // Add session form state
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [formTitle, setFormTitle] = useState('');
  const [formSubject, setFormSubject] = useState('');
  const [formTopic, setFormTopic] = useState('');
  const [formDate, setFormDate] = useState(selectedDate);
  const [formStart, setFormStart] = useState('');
  const [formStartPeriod, setFormStartPeriod] = useState('AM');
  const [formEnd, setFormEnd] = useState('');
  const [formEndPeriod, setFormEndPeriod] = useState('AM');
  const [formRemind, setFormRemind] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [picker, setPicker] = useState(null); // 'date' | 'start' | 'end' | null
  const [planGeneratorVisible, setPlanGeneratorVisible] = useState(false);
  const formScrollRef = useRef(null);

  const clearFormError = useCallback((field) => {
    setFormErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  }, []);

  const resetForm = useCallback(
    (date = selectedDate) => {
      setFormTitle('');
      setFormSubject('');
      setFormTopic('');
      setFormDate(date);
      setFormStart('');
      setFormStartPeriod('AM');
      setFormEnd('');
      setFormEndPeriod('AM');
      setFormRemind(false);
      setFormErrors({});
    },
    [selectedDate],
  );

  const openAddModal = useCallback(() => {
    resetForm(selectedDate);
    setAddModalVisible(true);
  }, [resetForm, selectedDate]);

  const closeAddModal = useCallback(() => {
    setAddModalVisible(false);
  }, []);

  const handleAddSession = async () => {
    if (saving) return;
    if (!ownerUid) {
      showToast({ tone: 'error', title: 'Sign in required', message: 'Sign in to save sessions.' });
      return;
    }

    const title = formTitle.trim();
    const validation = validateSessionDraft({
      title,
      date: formDate,
      start: formStart,
      startPeriod: formStartPeriod,
      end: formEnd,
      endPeriod: formEndPeriod,
      today,
    });

    if (!validation.isValid) {
      setFormErrors(validation.errors);
      // Bring the highlighted fields back into view when the form is scrolled.
      formScrollRef.current?.scrollTo({ y: 0, animated: true });
      const firstError = Object.values(validation.errors)[0];
      showToast({ tone: 'error', title: 'Check your session', message: firstError });
      return;
    }

    setSaving(true);
    try {
      await addSession({
        ownerUid,
        session: {
          title,
          subject: formSubject.trim(),
          topic: formTopic.trim(),
          date: validation.date,
          startTime: validation.startTime,
          endTime: validation.endTime,
          remind: formRemind,
        },
      });
      // Show the day the session was saved to, even if it differs from the
      // currently selected day.
      selectDate(validation.date);
      setAddModalVisible(false);
      resetForm(validation.date);
      showToast({
        tone: 'success',
        title: 'Session added',
        message: `${title} saved for ${formatDateLong(validation.date)}.`,
      });
    } catch (err) {
      showToast({
        tone: 'error',
        title: 'Add failed',
        message: err?.message || 'Could not add session.',
      });
    } finally {
      setSaving(false);
    }
  };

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
      setFormDate(key);
      clearFormError('date');
    },
    [selectDate, clearFormError],
  );

  const handleChangeWeek = useCallback(
    (direction) => {
      const next = addDaysToKey(selectedDate, direction * 7);
      selectDate(next);
      setFormDate(next);
      clearFormError('date');
    },
    [selectedDate, selectDate, clearFormError],
  );

  const handleSelectToday = useCallback(() => {
    selectDate(today);
    setFormDate(today);
    clearFormError('date');
  }, [selectDate, today, clearFormError]);

  const renderAddModal = () => (
    <Modal
      visible={addModalVisible}
      transparent
      animationType="fade"
      onRequestClose={closeAddModal}
    >
      <KeyboardAvoidingView
        style={styles.modalBackdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          // Typed text is kept: only an untouched form closes on a backdrop tap.
          onPress={formTitle || formSubject || formTopic ? undefined : closeAddModal}
          accessibilityLabel="Close add session"
        />
        <View style={[styles.modalCard, { backgroundColor: colors.surface }]}>
          <View style={styles.modalHead}>
            <View style={styles.modalHeadLeft}>
              <View style={[styles.modalIcon, { backgroundColor: colors.primarySoft }]}>
                <Ionicons name="calendar-outline" size={20} color={colors.primary} />
              </View>
              <View style={styles.flex}>
                <Text variant="headlineSm" color={colors.textHeading}>
                  New Study Session
                </Text>
                <Text variant="bodySm" color={colors.textMuted}>
                  Block time for focused learning.
                </Text>
              </View>
            </View>
            <Pressable
              onPress={closeAddModal}
              hitSlop={10}
              style={styles.modalClose}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <Ionicons name="close" size={22} color={colors.textMuted} />
            </Pressable>
          </View>

          <ScrollView
            ref={formScrollRef}
            style={styles.modalScroll}
            contentContainerStyle={styles.modalBody}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {Object.keys(formErrors).length > 0 ? (
              <View style={[styles.formErrorBanner, { backgroundColor: colors.dangerSoft }]}>
                <Ionicons name="alert-circle" size={16} color={colors.danger} />
                <Text variant="labelSm" color={colors.danger} style={styles.flex}>
                  Please fix the highlighted fields before saving.
                </Text>
              </View>
            ) : null}

            <Input
              label="Session title"
              value={formTitle}
              onChangeText={(text) => {
                setFormTitle(text);
                clearFormError('title');
              }}
              placeholder="e.g. Raft Review"
              autoCapitalize="sentences"
              icon="create-outline"
              error={formErrors.title}
            />

            <View style={styles.modalRow}>
              <Input
                label="Subject"
                value={formSubject}
                onChangeText={setFormSubject}
                placeholder="e.g. Biology"
                autoCapitalize="words"
                style={styles.modalInputHalf}
              />
              <Input
                label="Topic"
                value={formTopic}
                onChangeText={setFormTopic}
                placeholder="e.g. Consensus"
                autoCapitalize="sentences"
                style={styles.modalInputHalf}
              />
            </View>

            <PickerField
              label="Date"
              icon="calendar-outline"
              value={isValidDateKey(formDate) ? formatDateLong(formDate) : ''}
              placeholder="Select a date"
              error={formErrors.date}
              onPress={() => setPicker('date')}
            />

            <View style={styles.modalRow}>
              <View style={styles.modalInputHalf}>
                <PickerField
                  label="Start"
                  icon="time-outline"
                  value={formStart ? `${formStart} ${formStartPeriod}` : ''}
                  placeholder="Pick time"
                  error={formErrors.start}
                  onPress={() => setPicker('start')}
                />
              </View>
              <View style={styles.modalInputHalf}>
                <PickerField
                  label="End"
                  icon="time-outline"
                  value={formEnd ? `${formEnd} ${formEndPeriod}` : ''}
                  placeholder="Pick time"
                  error={formErrors.end}
                  onPress={() => setPicker('end')}
                />
              </View>
            </View>

            {picker === 'date' ? (
              <DateTimePicker
                value={isValidDateKey(formDate) ? new Date(`${formDate}T12:00:00`) : new Date()}
                mode="date"
                minimumDate={new Date()}
                onChange={(event, picked) => {
                  setPicker(Platform.OS === 'ios' ? 'date' : null);
                  if (event.type !== 'dismissed' && picked) {
                    setFormDate(formatDateKey(picked));
                    clearFormError('date');
                  }
                }}
              />
            ) : null}
            {picker === 'start' || picker === 'end' ? (
              <DateTimePicker
                value={
                  picker === 'start'
                    ? fromTimeFields(formStart, formStartPeriod, 9)
                    : fromTimeFields(formEnd, formEndPeriod, 10)
                }
                mode="time"
                is24Hour={false}
                onChange={(event, picked) => {
                  const which = picker;
                  setPicker(Platform.OS === 'ios' ? which : null);
                  if (event.type === 'dismissed' || !picked) return;
                  const { text, period } = toTimeFields(picked);
                  if (which === 'start') {
                    setFormStart(text);
                    setFormStartPeriod(period);
                    clearFormError('start');
                  } else {
                    setFormEnd(text);
                    setFormEndPeriod(period);
                    clearFormError('end');
                  }
                }}
              />
            ) : null}

            <Pressable
              style={[
                styles.remindRow,
                {
                  backgroundColor: formRemind ? colors.primarySoft : colors.surfaceAlt,
                  borderColor: formRemind ? colors.primary : 'transparent',
                },
              ]}
              onPress={() => setFormRemind((current) => !current)}
              accessibilityRole="switch"
              accessibilityState={{ checked: formRemind }}
            >
              <View
                style={[
                  styles.remindIcon,
                  { backgroundColor: formRemind ? colors.primary : colors.surface },
                ]}
              >
                <Ionicons
                  name={formRemind ? 'notifications' : 'notifications-off-outline'}
                  size={17}
                  color={formRemind ? '#FFFFFF' : colors.textMuted}
                />
              </View>
              <View style={styles.flex}>
                <Text variant="title" color={colors.textHeading}>
                  Reminder
                </Text>
                <Text variant="bodySm" color={colors.textMuted}>
                  {formRemind
                    ? 'You’ll get a nudge before this session.'
                    : 'No reminder for this session.'}
                </Text>
              </View>
              <View
                style={[
                  styles.switchTrack,
                  {
                    backgroundColor: formRemind ? colors.primary : colors.border,
                    justifyContent: formRemind ? 'flex-end' : 'flex-start',
                  },
                ]}
              >
                <View style={styles.switchKnob} />
              </View>
            </Pressable>
          </ScrollView>

          <View style={styles.modalBtnRow}>
            <Button
              label="Cancel"
              variant="outline"
              fullWidth={false}
              onPress={closeAddModal}
              style={styles.modalBtn}
            />
            <Button
              label="Save Session"
              icon="checkmark-circle"
              fullWidth={false}
              loading={saving}
              disabled={saving}
              onPress={handleAddSession}
              style={styles.modalBtn}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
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
        <ScreenHeader title="Study Planner" />

        <WeekStrip
          days={week}
          activeKey={selectedDate}
          todayKey={today}
          sessionCounts={sessionCounts}
          onSelectDay={handleSelectDay}
          onSelectToday={handleSelectToday}
          onChangeWeek={handleChangeWeek}
        />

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

        <SectionHeader
          eyebrow={formatDateLong(selectedDate)}
          title="Scheduled Sessions"
          action="+ Add"
          onPressAction={openAddModal}
        />

        {day.sessions.length > 0 ? (
          day.sessions.map((session) => (
            <SessionCard
              key={session.id}
              session={session}
              onToggleDone={() => handleToggleDone(session.id)}
              overdue={isOverdue(session, today, nowMinutes)}
              onDelete={() => setDeleteTarget(session)}
              onToggleRemind={() => handleToggleRemind(session.id, session.remind)}
            />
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

      {renderAddModal()}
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
  content: { paddingHorizontal: 16, paddingBottom: 32, gap: 16 },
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '90%',
    borderRadius: 24,
    padding: 20,
    gap: 14,
  },
  modalHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  modalHeadLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  modalIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalClose: { padding: 4, marginTop: -2 },
  modalScroll: { flexShrink: 1 },
  modalBody: { gap: 12, paddingBottom: 2 },
  formErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
  },
  modalRow: { flexDirection: 'row', gap: 12 },
  modalInputHalf: { flex: 1 },
  remindRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  remindIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchTrack: {
    width: 46,
    height: 26,
    borderRadius: 13,
    padding: 3,
    flexDirection: 'row',
    alignItems: 'center',
  },
  switchKnob: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#FFFFFF' },
  modalBtnRow: { flexDirection: 'row', gap: 12 },
  modalBtn: { flex: 1 },
});
