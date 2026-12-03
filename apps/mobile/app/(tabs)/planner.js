import { useState, useCallback, useEffect } from 'react';
import { ScrollView, StyleSheet, View, Pressable, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../src/components/Text';
import { Input } from '../../src/components/Input';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { Screen } from '../../src/components/Screen';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { SectionHeader } from '../../src/components/SectionHeader';
import { Badge } from '../../src/components/Badge';
import { WeekStrip } from '../../src/features/planner/WeekStrip';
import { SessionCard } from '../../src/features/planner/SessionCard';
import {
  usePlannerStore,
  selectFocus,
  selectLoad,
  selectRecommendation,
  getWeekDays,
} from '../../src/stores/plannerStore';
import { useAuthStore } from '../../src/stores/authStore';
import { useTheme } from '../../src/theme/ThemeProvider';
import { useToast } from '../../src/components/Toast';

export default function PlannerScreen() {
  const theme = useTheme();
  const { colors } = theme;
  const { showToast } = useToast();
  const { user } = useAuthStore();
  const sessions = usePlannerStore((state) => state.sessions);
  const error = usePlannerStore((state) => state.error);
  const load = usePlannerStore((state) => state.load);
  const selectDate = usePlannerStore((state) => state.selectDate);
  const selectedDate = usePlannerStore((state) => state.selectedDate);
  const addSession = usePlannerStore((state) => state.addSession);
  const toggleSession = usePlannerStore((state) => state.toggleSession);
  const removeSession = usePlannerStore((state) => state.removeSession);
  const updateSession = usePlannerStore((state) => state.updateSession);

  const ownerUid = user?.uid ?? 'demo-user';

  const focus = selectFocus({ sessions, selectedDate });
  const loadInfo = selectLoad({ sessions, selectedDate });
  const recommendation = selectRecommendation({ sessions, selectedDate });
  const daySessions = sessions.filter((s) => s.date === selectedDate);

  const week = getWeekDays(selectedDate);

  useEffect(() => {
    if (ownerUid) {
      load(ownerUid);
    }
  }, [load, ownerUid]);

  // Add session form state
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [formTitle, setFormTitle] = useState('');
  const [formSubject, setFormSubject] = useState('');
  const [formTopic, setFormTopic] = useState('');
  const [formDate, setFormDate] = useState(selectedDate);
  const [formStart, setFormStart] = useState('');
  const [formEnd, setFormEnd] = useState('');
  const [formRemind, setFormRemind] = useState(false);

  const handleAddSession = async () => {
    if (!formTitle.trim()) {
      showToast({ tone: 'error', title: 'Invalid', message: 'Session title is required.' });
      return;
    }
    try {
      await addSession({
        ownerUid,
        session: {
          title: formTitle.trim(),
          subject: formSubject.trim(),
          topic: formTopic.trim(),
          date: formDate || selectedDate,
          startTime: formStart,
          endTime: formEnd,
          remind: formRemind,
        },
      });
      setAddModalVisible(false);
      setFormTitle('');
      setFormSubject('');
      setFormTopic('');
      setFormDate(selectedDate);
      setFormStart('');
      setFormEnd('');
      setFormRemind(false);
      showToast({ tone: 'success', title: 'Session added', message: `${formTitle.trim()} scheduled.` });
    } catch (err) {
      showToast({ tone: 'error', title: 'Add failed', message: err?.message || 'Could not add session.' });
    }
  };

  const handleToggleDone = useCallback(
    (sessionId) => {
      if (!ownerUid) return;
      toggleSession({ sessionId, ownerUid }).catch((err) =>
        showToast({ tone: 'error', title: 'Update failed', message: err?.message || 'Could not update session.' }),
      );
    },
    [ownerUid, toggleSession, showToast],
  );

  const handleDelete = useCallback(
    (sessionId) => {
      if (!ownerUid) return;
      removeSession({ sessionId, ownerUid }).catch((err) =>
        showToast({ tone: 'error', title: 'Delete failed', message: err?.message || 'Could not delete session.' }),
      );
    },
    [ownerUid, removeSession, showToast],
  );

  const handleToggleRemind = useCallback(
    (sessionId, current) => {
      if (!ownerUid) return;
      updateSession({ sessionId, ownerUid, updates: { remind: !current } }).catch((err) =>
        showToast({ tone: 'error', title: 'Update failed', message: err?.message || 'Could not update reminder.' }),
      );
    },
    [ownerUid, updateSession, showToast],
  );

  const handleSelectDay = useCallback(
    (key) => {
      selectDate(key);
      setFormDate(key);
    },
    [selectDate],
  );

  const renderAddModal = () => (
    <Modal
      visible={addModalVisible}
      transparent
      animationType="fade"
      onRequestClose={() => setAddModalVisible(false)}
    >
      <Pressable style={styles.modalBackdrop} onPress={() => setAddModalVisible(false)}>
        <Pressable style={[styles.modalCard, { backgroundColor: colors.surface }]} onPress={() => {}}>
          <Text variant="headlineSm" color={colors.textHeading} style={styles.modalTitle}>
            Add Study Session
          </Text>

          <Input
            label="Session title"
            value={formTitle}
            onChangeText={setFormTitle}
            placeholder="e.g. Raft Review"
            autoCapitalize="sentences"
            style={styles.modalInput}
          />

          <View style={styles.modalRow}>
            <Input
              label="Subject"
              value={formSubject}
              onChangeText={setFormSubject}
              placeholder="e.g. CS 401"
              autoCapitalize="characters"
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

          <View style={styles.modalRow}>
            <Input
              label="Date"
              value={formDate}
              onChangeText={setFormDate}
              placeholder="YYYY-MM-DD"
              keyboardType="numeric"
              style={styles.modalInputHalf}
            />
            <View style={styles.modalRowInner}>
              <Input
                label="Start"
                value={formStart}
                onChangeText={setFormStart}
                placeholder="HH:MM"
                keyboardType="numeric"
                maxLength={5}
                style={styles.modalInputHalf}
              />
              <Input
                label="End"
                value={formEnd}
                onChangeText={setFormEnd}
                placeholder="HH:MM"
                keyboardType="numeric"
                maxLength={5}
                style={styles.modalInputHalf}
              />
            </View>
          </View>

          <Pressable
            style={[styles.remindRow, { backgroundColor: formRemind ? colors.primarySoft : colors.surfaceAlt }]}
            onPress={() => setFormRemind((r) => !r)}
          >
            <Ionicons name={formRemind ? 'bell' : 'bell-outline'} size={18} color={colors.primary} />
            <Text variant="labelSm" color={colors.textHeading} style={styles.remindLabel}>
              {formRemind ? 'Reminder ON' : 'Reminder OFF'}
            </Text>
          </Pressable>

          <View style={styles.modalBtnRow}>
            <Button label="Cancel" variant="outline" fullWidth={false} onPress={() => setAddModalVisible(false)} />
            <Button label="Save" icon="checkmark-circle" fullWidth={false} onPress={handleAddSession} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );

  return (
    <Screen edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ScreenHeader title="Study Planner" />

        <WeekStrip days={week} activeKey={selectedDate} onSelectDay={handleSelectDay} />

        <View style={[styles.focus, { backgroundColor: colors.copilotFrom }]}>
          <View style={styles.focusHead}>
            <Text variant="labelSm" color="#FFFFFF" style={styles.focusLabel}>
              {focus.label}
            </Text>
            <Badge label={focus.percentLabel} tone="glass" style={styles.glassBadge} />
          </View>
          <Text variant="headlineMd" color="#FFFFFF">{loadInfo.title}</Text>
          <Text variant="bodySm" color="rgba(255,255,255,0.85)">{loadInfo.detail}</Text>
          <View style={styles.loadTrack}>
            <View style={[styles.loadFill, { width: `${focus.percent}%`, backgroundColor: colors.aiAccent }]} />
            <View style={styles.loadSegment} />
            <View style={styles.loadSegment} />
          </View>
        </View>

        <SectionHeader title="Scheduled Sessions" />

        {daySessions.length > 0 ? (
          daySessions.map((s) => (
            <SessionCard
              key={s.id}
              session={s}
              onToggleDone={() => handleToggleDone(s.id)}
              onDelete={() => handleDelete(s.id)}
              onToggleRemind={() => handleToggleRemind(s.id, s.remind)}
            />
          ))
        ) : (
          <View style={styles.emptyWrap}>
            <View style={[styles.emptyIcon, { backgroundColor: colors.surfaceAlt }]}>
              <Ionicons name="calendar-outline" size={40} color={colors.textMuted} />
            </View>
            <Text variant="title" color={colors.textHeading} style={styles.emptyTitle}>
              No sessions scheduled
            </Text>
            <Text variant="body" color={colors.textMuted} style={styles.emptySub}>
              Tap + below to add a study session for {new Date(selectedDate + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'long' })}.
            </Text>
          </View>
        )}

        <Button label="Add Study Session" icon="add-circle-outline" onPress={() => setAddModalVisible(true)} />

        <Card style={[styles.rec, { backgroundColor: colors.primarySoft }]}>
          <View style={[styles.recIcon, { backgroundColor: colors.primary }]}>
            <Ionicons name="bulb-outline" size={20} color="#FFFFFF" />
          </View>
          <View style={styles.flex}>
            <Text variant="label" color={colors.primary} style={styles.recLabel}>
              ⚡ AI RECOMMENDATION
            </Text>
            <Text variant="bodySm" color={colors.textBody}>{recommendation}</Text>
          </View>
        </Card>
      </ScrollView>

      {renderAddModal()}

      {error && (
        <View style={[styles.errorBanner, { backgroundColor: colors.dangerSoft }]}>
          <Text variant="labelSm" color={colors.danger}>
            {error}
          </Text>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 24, gap: 16 },
  flex: { flex: 1, gap: 6 },
  focus: { borderRadius: 22, padding: 18, gap: 8 },
  focusHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  focusLabel: { letterSpacing: 0.6 },
  glassBadge: { backgroundColor: 'rgba(255,255,255,0.18)' },
  loadTrack: { flexDirection: 'row', gap: 6, marginTop: 6 },
  loadFill: { height: 6, borderRadius: 3 },
  loadSegment: { flex: 1, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.25)' },
  rec: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  recIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recLabel: { letterSpacing: 0.6 },
  recActions: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 },
  emptyWrap: { alignItems: 'center', gap: 12, paddingVertical: 60 },
  emptyIcon: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { marginTop: 8 },
  emptySub: { textAlign: 'center', paddingHorizontal: 40 },
  errorBanner: {
    padding: 12,
    borderRadius: 12,
    marginHorizontal: 16,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 22,
    padding: 22,
    alignItems: 'stretch',
    gap: 12,
  },
  modalTitle: { textAlign: 'center', marginBottom: 8 },
  modalRow: { flexDirection: 'row', gap: 12 },
  modalRowInner: { flexDirection: 'row', gap: 12, flex: 1 },
  modalInput: { marginBottom: 4 },
  modalInputHalf: { flex: 1, marginBottom: 4 },
  modalBtnRow: { flexDirection: 'row', gap: 12, marginTop: 4 },
  remindRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    width: '100%',
  },
  remindLabel: { marginLeft: 6 },
  modalActions: { flexDirection: 'row', gap: 12, width: '100%', marginTop: 4 },
  modalAction: { flex: 1 },
});
