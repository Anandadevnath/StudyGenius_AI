import { useCallback, useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';

import { Text } from '../../components/Text';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { useToast } from '../../components/Toast';
import { useTheme } from '../../theme/ThemeProvider';
import { PickerField } from './PickerField';
import {
  formatDateKey,
  formatDateLong,
  isValidDateKey,
  parseTimeInput,
  validateSessionDraft,
} from '../../stores/plannerStore';

const pad2 = (n) => String(n).padStart(2, '0');

/** Date picked in the time dialog -> the 12-hour text + period the form stores. */
function toTimeFields(date) {
  const hours = date.getHours();
  return {
    text: `${((hours + 11) % 12) + 1}:${pad2(date.getMinutes())}`,
    period: hours >= 12 ? 'PM' : 'AM',
  };
}

/** Stored 24-hour "HH:MM" -> the 12-hour text + period the form stores. */
function fromTime24(value) {
  const [h, m] = String(value || '').split(':').map(Number);
  if (!Number.isInteger(h) || !Number.isInteger(m)) return { text: '', period: 'AM' };
  return toTimeFields(new Date(2000, 0, 1, h, m));
}

/** Form text + period -> a Date for the picker's starting value. */
function toPickerDate(text, period, fallbackHour) {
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

/**
 * Add or edit a study session. `session` set means edit mode.
 * `onSubmit(draft)` must resolve on success and throw on failure.
 */
export function AddSessionModal({ visible, session, defaultDate, today, onClose, onSubmit }) {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const editing = Boolean(session);

  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [topic, setTopic] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [start, setStart] = useState({ text: '', period: 'AM' });
  const [end, setEnd] = useState({ text: '', period: 'AM' });
  const [remind, setRemind] = useState(false);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [picker, setPicker] = useState(null); // 'date' | 'start' | 'end' | null
  const scrollRef = useRef(null);

  // Fill the form each time the modal opens.
  useEffect(() => {
    if (!visible) return;
    setTitle(session?.title ?? '');
    setSubject(session?.subject ?? '');
    setTopic(session?.topic ?? '');
    setDate(session?.date ?? defaultDate);
    setStart(session ? fromTime24(session.startTime) : { text: '', period: 'AM' });
    setEnd(session ? fromTime24(session.endTime) : { text: '', period: 'AM' });
    setRemind(Boolean(session?.remind));
    setErrors({});
    setPicker(null);
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  const clearError = useCallback((field) => {
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  }, []);

  const handleSave = async () => {
    if (saving) return;
    const trimmed = title.trim();
    const validation = validateSessionDraft({
      title: trimmed,
      date,
      start: start.text,
      startPeriod: start.period,
      end: end.text,
      endPeriod: end.period,
      // An existing session may keep a date that is now in the past.
      today: editing && session.date < today ? session.date : today,
    });

    if (!validation.isValid) {
      setErrors(validation.errors);
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      showToast({
        tone: 'error',
        title: 'Check your session',
        message: Object.values(validation.errors)[0],
      });
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        title: trimmed,
        subject: subject.trim(),
        topic: topic.trim(),
        date: validation.date,
        startTime: validation.startTime,
        endTime: validation.endTime,
        remind,
      });
    } catch (err) {
      showToast({
        tone: 'error',
        title: editing ? 'Update failed' : 'Add failed',
        message: err?.message || 'Could not save session.',
      });
    } finally {
      setSaving(false);
    }
  };

  const dirty = Boolean(title || subject || topic);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          // Typed text is kept: only an untouched form closes on a backdrop tap.
          onPress={dirty ? undefined : onClose}
          accessibilityLabel="Close session form"
        />
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <View style={styles.head}>
            <View style={styles.headLeft}>
              <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
                <Ionicons
                  name={editing ? 'create-outline' : 'calendar-outline'}
                  size={20}
                  color={colors.primary}
                />
              </View>
              <View style={styles.flex}>
                <Text variant="headlineSm" color={colors.textHeading}>
                  {editing ? 'Edit Session' : 'New Study Session'}
                </Text>
                <Text variant="bodySm" color={colors.textMuted}>
                  {editing ? 'Change the details below.' : 'Block time for focused learning.'}
                </Text>
              </View>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              style={styles.close}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <Ionicons name="close" size={22} color={colors.textMuted} />
            </Pressable>
          </View>

          <ScrollView
            ref={scrollRef}
            style={styles.scroll}
            contentContainerStyle={styles.body}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {Object.keys(errors).length > 0 ? (
              <View style={[styles.errorBanner, { backgroundColor: colors.dangerSoft }]}>
                <Ionicons name="alert-circle" size={16} color={colors.danger} />
                <Text variant="labelSm" color={colors.danger} style={styles.flex}>
                  Please fix the highlighted fields before saving.
                </Text>
              </View>
            ) : null}

            <Input
              label="Session title"
              value={title}
              onChangeText={(text) => {
                setTitle(text);
                clearError('title');
              }}
              placeholder="e.g. Raft Review"
              autoCapitalize="sentences"
              icon="create-outline"
              error={errors.title}
            />

            <View style={styles.row}>
              <Input
                label="Subject"
                value={subject}
                onChangeText={setSubject}
                placeholder="e.g. Biology"
                autoCapitalize="words"
                style={styles.half}
              />
              <Input
                label="Topic"
                value={topic}
                onChangeText={setTopic}
                placeholder="e.g. Consensus"
                autoCapitalize="sentences"
                style={styles.half}
              />
            </View>

            <PickerField
              label="Date"
              icon="calendar-outline"
              value={isValidDateKey(date) ? formatDateLong(date) : ''}
              placeholder="Select a date"
              error={errors.date}
              onPress={() => setPicker('date')}
            />

            <View style={styles.row}>
              <View style={styles.half}>
                <PickerField
                  label="Start"
                  icon="time-outline"
                  value={start.text ? `${start.text} ${start.period}` : ''}
                  placeholder="Pick time"
                  error={errors.start}
                  onPress={() => setPicker('start')}
                />
              </View>
              <View style={styles.half}>
                <PickerField
                  label="End"
                  icon="time-outline"
                  value={end.text ? `${end.text} ${end.period}` : ''}
                  placeholder="Pick time"
                  error={errors.end}
                  onPress={() => setPicker('end')}
                />
              </View>
            </View>

            {picker === 'date' ? (
              <DateTimePicker
                value={isValidDateKey(date) ? new Date(`${date}T12:00:00`) : new Date()}
                mode="date"
                minimumDate={editing && session.date < today ? undefined : new Date()}
                onChange={(event, picked) => {
                  setPicker(Platform.OS === 'ios' ? 'date' : null);
                  if (event.type !== 'dismissed' && picked) {
                    setDate(formatDateKey(picked));
                    clearError('date');
                  }
                }}
              />
            ) : null}
            {picker === 'start' || picker === 'end' ? (
              <DateTimePicker
                value={
                  picker === 'start'
                    ? toPickerDate(start.text, start.period, 9)
                    : toPickerDate(end.text, end.period, 10)
                }
                mode="time"
                is24Hour={false}
                onChange={(event, picked) => {
                  const which = picker;
                  setPicker(Platform.OS === 'ios' ? which : null);
                  if (event.type === 'dismissed' || !picked) return;
                  const { text, period } = toTimeFields(picked);
                  if (which === 'start') setStart({ text, period });
                  else setEnd({ text, period });
                  clearError(which);
                }}
              />
            ) : null}

            <Pressable
              style={[
                styles.remindRow,
                {
                  backgroundColor: remind ? colors.primarySoft : colors.surfaceAlt,
                  borderColor: remind ? colors.primary : 'transparent',
                },
              ]}
              onPress={() => setRemind((current) => !current)}
              accessibilityRole="switch"
              accessibilityState={{ checked: remind }}
            >
              <View
                style={[styles.remindIcon, { backgroundColor: remind ? colors.primary : colors.surface }]}
              >
                <Ionicons
                  name={remind ? 'notifications' : 'notifications-off-outline'}
                  size={17}
                  color={remind ? '#FFFFFF' : colors.textMuted}
                />
              </View>
              <View style={styles.flex}>
                <Text variant="title" color={colors.textHeading}>
                  Reminder
                </Text>
                <Text variant="bodySm" color={colors.textMuted}>
                  {remind ? 'You’ll get a nudge before this session.' : 'No reminder for this session.'}
                </Text>
              </View>
              <View
                style={[
                  styles.switchTrack,
                  {
                    backgroundColor: remind ? colors.primary : colors.border,
                    justifyContent: remind ? 'flex-end' : 'flex-start',
                  },
                ]}
              >
                <View style={styles.switchKnob} />
              </View>
            </Pressable>
          </ScrollView>

          <View style={styles.btnRow}>
            <Button
              label="Cancel"
              variant="outline"
              fullWidth={false}
              onPress={onClose}
              style={styles.btn}
            />
            <Button
              label={editing ? 'Save Changes' : 'Save Session'}
              icon="checkmark-circle"
              fullWidth={false}
              loading={saving}
              disabled={saving}
              onPress={handleSave}
              style={styles.btn}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: { width: '100%', maxWidth: 420, maxHeight: '90%', borderRadius: 24, padding: 20, gap: 14 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  headLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  icon: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  close: { padding: 4, marginTop: -2 },
  scroll: { flexShrink: 1 },
  body: { gap: 12, paddingBottom: 2 },
  errorBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 10 },
  row: { flexDirection: 'row', gap: 12 },
  half: { flex: 1 },
  remindRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  remindIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  switchTrack: {
    width: 46,
    height: 26,
    borderRadius: 13,
    padding: 3,
    flexDirection: 'row',
    alignItems: 'center',
  },
  switchKnob: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#FFFFFF' },
  btnRow: { flexDirection: 'row', gap: 12 },
  btn: { flex: 1 },
});

export default AddSessionModal;
