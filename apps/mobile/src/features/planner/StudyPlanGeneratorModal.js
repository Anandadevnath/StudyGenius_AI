import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';

import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { Text } from '../../components/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { generateStudyPlan } from '../../services/api/studyPlan';
import { pad2 } from '../../utils/format';
import { formatDateKey, isValidDateKey, todayKey } from '../../stores/plannerStore';

const MAX_TOPICS = 12;
const DEFAULT_DAILY_MINUTES = 90;
const DEFAULT_START_TIME = '18:00';

function parseTopics(value) {
  return value.split(/[\n,;]+/).map((topic) => topic.trim()).filter(Boolean);
}

function addMinutesToTime(time, minutes) {
  const [hours, mins] = time.split(':').map(Number);
  const total = hours * 60 + mins + minutes;
  if (total >= 24 * 60) return null;
  return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
}

export function StudyPlanGeneratorModal({ visible, onClose, onSave }) {
  const theme = useTheme();
  const { colors } = theme;
  const [topicsText, setTopicsText] = useState('');
  const [examDate, setExamDate] = useState('');
  const [pickingDate, setPickingDate] = useState(false);
  const [dailyMinutesText, setDailyMinutesText] = useState(String(DEFAULT_DAILY_MINUTES));
  const [startTime, setStartTime] = useState(DEFAULT_START_TIME);
  const [sessions, setSessions] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const today = todayKey();
  const topics = useMemo(() => parseTopics(topicsText), [topicsText]);
  const dailyMinutes = Number(dailyMinutesText);

  const handleGenerate = async () => {
    setError('');
    setSessions([]);
    if (topics.length < 1 || topics.length > MAX_TOPICS) {
      setError(`Enter between 1 and ${MAX_TOPICS} topics, separated by commas or new lines.`);
      return;
    }
    if (!isValidDateKey(examDate) || examDate < today) {
      setError('Select an exam date today or later.');
      return;
    }
    if (!Number.isInteger(dailyMinutes) || dailyMinutes < 15 || dailyMinutes > 480) {
      setError('Available study time must be between 15 and 480 minutes per day.');
      return;
    }
    setBusy(true);
    try {
      const plan = await generateStudyPlan({
        topics,
        startDate: today,
        examDate,
        availableMinutesPerDay: dailyMinutes,
      });
      setSessions(plan.sessions.map((session) => ({ ...session })));
    } catch (requestError) {
      setError(requestError?.message || 'Could not create a plan. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const updateSession = (index, updates) => {
    setSessions((current) => current.map((session, itemIndex) => (
      itemIndex === index ? { ...session, ...updates } : session
    )));
  };

  const handleSave = async () => {
    setError('');
    if (!sessions.length) return;
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)) {
      setError('Enter a start time using 24-hour HH:MM format.');
      return;
    }
    const totals = new Map();
    for (const session of sessions) {
      if (!session.title.trim() || !isValidDateKey(session.date) || session.date < today || session.date > examDate) {
        setError('Check each session title and date. Dates must be between today and your exam.');
        return;
      }
      const total = (totals.get(session.date) || 0) + session.durationMinutes;
      totals.set(session.date, total);
      if (total > dailyMinutes) {
        setError(`Sessions on ${session.date} exceed your daily study-time limit.`);
        return;
      }
      if (!addMinutesToTime(startTime, total)) {
        setError('A session would run past midnight. Choose an earlier start time.');
        return;
      }
    }

    setBusy(true);
    try {
      const elapsedByDate = new Map();
      const editableSessions = sessions.map((session) => {
        const elapsed = elapsedByDate.get(session.date) || 0;
        const sessionStartTime = addMinutesToTime(startTime, elapsed);
        elapsedByDate.set(session.date, elapsed + session.durationMinutes);
        return {
          title: session.title.trim(),
          topic: session.topic,
          date: session.date,
          startTime: sessionStartTime,
          endTime: addMinutesToTime(sessionStartTime, session.durationMinutes),
          remind: false,
        };
      });
      await onSave(editableSessions);
      setSessions([]);
      setTopicsText('');
      setExamDate('');
      onClose();
    } catch (saveError) {
      setError(saveError?.message || 'Could not save all sessions. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close study plan generator" />
        <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <View style={styles.header}>
            <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="sparkles" size={20} color={colors.primary} />
            </View>
            <View style={styles.headerText}>
              <Text variant="headlineSm" color={colors.textHeading}>Build a study plan</Text>
              <Text variant="bodySm" color={colors.textMuted}>AI suggestions stay editable until you save them.</Text>
            </View>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" hitSlop={10}>
              <Ionicons name="close" size={22} color={colors.textMuted} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            <View>
              <Text variant="title" color={colors.textHeading} style={styles.label}>Topics</Text>
              <TextInput
                value={topicsText}
                onChangeText={setTopicsText}
                placeholder="For example: cell structure, genetics, evolution"
                placeholderTextColor={colors.textMuted}
                multiline
                maxLength={1200}
                textAlignVertical="top"
                accessibilityLabel="Study topics"
                style={[styles.topicsField, { color: colors.textHeading, backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}
              />
              <Text variant="labelSm" color={colors.textMuted}>{topics.length} / {MAX_TOPICS} topics</Text>
            </View>
            <Text variant="title" color={colors.textHeading} style={styles.dateLabel}>
              Exam date
            </Text>
            <Pressable
              onPress={() => setPickingDate(true)}
              accessibilityRole="button"
              accessibilityLabel="Choose exam date"
              style={[styles.examDateField, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <Ionicons name="calendar-outline" size={20} color={colors.iconMuted} />
              <Text variant="body" color={examDate ? colors.textHeading : colors.textMuted}>
                {examDate || 'Select a date'}
              </Text>
            </Pressable>
            {pickingDate ? (
              <DateTimePicker
                value={isValidDateKey(examDate) ? parseDateKey(examDate) : new Date()}
                mode="date"
                minimumDate={new Date()}
                onChange={(event, picked) => {
                  setPickingDate(Platform.OS === 'ios');
                  if (event.type !== 'dismissed' && picked) setExamDate(formatDateKey(picked));
                }}
              />
            ) : null}
            <View style={styles.row}>
              <Input
                label="Available per day (min)"
                value={dailyMinutesText}
                onChangeText={setDailyMinutesText}
                placeholder="90"
                keyboardType="number-pad"
                maxLength={3}
                icon="time-outline"
                style={styles.half}
              />
              <Input
                label="Preferred start (24h)"
                value={startTime}
                onChangeText={setStartTime}
                placeholder="18:00"
                keyboardType="numbers-and-punctuation"
                maxLength={5}
                icon="alarm-outline"
                style={styles.half}
              />
            </View>
            <Text variant="labelSm" color={colors.textMuted}>
              Suggestions are generated from your topics and schedule details. Review them before saving.
            </Text>

            {sessions.map((session, index) => (
              <Card key={`${session.date}-${session.topic}-${index}`} style={styles.sessionCard}>
                <View style={styles.sessionHead}>
                  <View style={[styles.sessionDot, { backgroundColor: colors.aiAccent }]} />
                  <Text variant="label" color={colors.textMuted} style={styles.sessionTopic}>{session.topic}</Text>
                  <Pressable
                    onPress={() => setSessions((current) => current.filter((_item, itemIndex) => itemIndex !== index))}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${session.title}`}
                    hitSlop={8}
                  >
                    <Ionicons name="close-circle-outline" size={20} color={colors.textMuted} />
                  </Pressable>
                </View>
                <TextInput
                  value={session.title}
                  onChangeText={(title) => updateSession(index, { title })}
                  accessibilityLabel={`Session title for ${session.topic}`}
                  style={[styles.editField, { color: colors.textHeading, borderColor: colors.border }]}
                />
                <View style={styles.sessionFoot}>
                  <TextInput
                    value={session.date}
                    onChangeText={(date) => updateSession(index, { date })}
                    accessibilityLabel={`Session date for ${session.topic}`}
                    style={[styles.dateField, { color: colors.textBody, borderColor: colors.border }]}
                  />
                  <Text variant="labelSm" color={colors.textMuted}>{session.durationMinutes} min</Text>
                </View>
              </Card>
            ))}

            {error ? (
              <View style={[styles.errorBox, { backgroundColor: colors.dangerSoft }]}>
                <Ionicons name="alert-circle" size={16} color={colors.danger} />
                <Text variant="labelSm" color={colors.danger} style={styles.errorText}>{error}</Text>
              </View>
            ) : null}
          </ScrollView>

          <View style={styles.actions}>
            <Button
              label={sessions.length ? 'Regenerate suggestions' : 'Generate suggestions'}
              icon="sparkles"
              variant="secondary"
              loading={busy && sessions.length === 0}
              disabled={busy}
              onPress={handleGenerate}
            />
            {sessions.length ? (
              <Button
                label={`Save ${sessions.length} session${sessions.length === 1 ? '' : 's'}`}
                icon="checkmark-circle-outline"
                loading={busy && sessions.length > 0}
                disabled={busy}
                onPress={handleSave}
              />
            ) : null}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function parseDateKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

const styles = StyleSheet.create({
  dateLabel: { marginBottom: 8 },
  examDateField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderRadius: 12,
  },
  backdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.55)', justifyContent: 'center', padding: 16 },
  sheet: { maxHeight: '94%', width: '100%', maxWidth: 520, alignSelf: 'center', borderRadius: 24, padding: 20, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerText: { flex: 1, gap: 2 },
  icon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  body: { gap: 14, paddingBottom: 4 },
  label: { marginBottom: 8 },
  topicsField: { minHeight: 82, borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 14, lineHeight: 20 },
  row: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  sessionCard: { gap: 8, padding: 12 },
  sessionHead: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  sessionDot: { width: 8, height: 8, borderRadius: 4 },
  sessionTopic: { flex: 1 },
  editField: { borderBottomWidth: 1, paddingVertical: 7, fontSize: 15 },
  sessionFoot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  dateField: { borderBottomWidth: 1, paddingVertical: 4, minWidth: 110, fontSize: 13 },
  errorBox: { flexDirection: 'row', gap: 8, borderRadius: 12, padding: 11, alignItems: 'flex-start' },
  errorText: { flex: 1 },
  actions: { gap: 8 },
});

export default StudyPlanGeneratorModal;
