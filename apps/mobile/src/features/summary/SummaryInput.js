import { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../components/Text';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Chip } from '../../components/Chip';
import { SegmentedControl } from '../../components/SegmentedControl';
import { FadeInView } from '../../components/FadeInView';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { useTheme } from '../../theme/ThemeProvider';
import { SUMMARY_CONTENT_MAX, SUMMARY_TITLE_MAX } from '../../services/api/summary';
import { MAX_RECORDING_SECONDS } from '../../hooks/useVoiceInput';
import { pad2 } from '../../utils/format';

const PLACEHOLDER =
  'Paste your study notes or lecture text here...\n\n' +
  'Example: "Raft is a consensus algorithm that ensures consistency across distributed nodes."';

const STYLES = [
  { value: 'concise', label: 'Concise', icon: 'flash-outline' },
  { value: 'comprehensive', label: 'Detailed', icon: 'library-outline' },
];
const STYLE_HINT = {
  concise: 'Short and quick to scan.',
  comprehensive: 'Longer, with more detail per point.',
};

function MicButton({ state, timer, onPress }) {
  const { colors } = useTheme();
  const pulse = useRef(new Animated.Value(1)).current;
  const recording = state === 'recording';
  const busy = state === 'starting' || state === 'transcribing';

  useEffect(() => {
    if (!recording) {
      pulse.setValue(1);
      return undefined;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.12, duration: 600, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 600, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [recording, pulse]);

  const tint = recording ? colors.danger : colors.primary;
  const label = state === 'starting' ? 'Starting…' : state === 'transcribing' ? 'Transcribing…' : recording ? `Stop ${timer}` : 'Speak';

  return (
    <Animated.View style={{ transform: [{ scale: pulse }] }}>
      <Pressable
        onPress={onPress}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel={recording ? 'Stop and transcribe' : 'Record study material'}
        accessibilityState={{ disabled: busy }}
        style={({ pressed }) => [
          styles.mic,
          { backgroundColor: recording ? colors.dangerSoft : colors.primarySoft, opacity: busy ? 0.62 : pressed ? 0.8 : 1 },
        ]}
      >
        {state === 'transcribing' ? (
          <ActivityIndicator size="small" color={colors.primary} />
        ) : (
          <Ionicons name={recording ? 'stop-circle-outline' : 'mic-outline'} size={18} color={tint} />
        )}
        <Text variant="labelSm" color={tint}>
          {label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

export function SummaryInput({
  content,
  onContentChange,
  title,
  onTitleChange,
  style,
  onStyleChange,
  notes,
  hasOtherNotes,
  loadingNoteId,
  onSelectNote,
  voice,
  onGenerate,
}) {
  const { colors } = useTheme();
  const inputStyle = { backgroundColor: colors.surface, borderColor: colors.border, color: colors.textHeading };

  return (
    <View style={styles.wrap}>
      <FadeInView>
        <Card style={styles.card}>
          <Text variant="title" color={colors.textHeading}>
            Study material
          </Text>
          <Text variant="bodySm" color={colors.textMuted}>
            Paste notes, pick a text note, or speak. AI turns it into a clear summary.
          </Text>

          {notes.length > 0 ? (
            <View style={styles.field}>
              <View style={styles.label}>
                <Ionicons name="folder-open-outline" size={15} color={colors.textMuted} />
                <Text variant="labelSm" color={colors.textBody}>
                  Text notes from your library
                </Text>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
                {notes.map((note) => {
                  const id = note.id ?? note.noteId;
                  return (
                    <Chip
                      key={id}
                      label={loadingNoteId === id ? 'Loading…' : note.title || 'Untitled'}
                      active={title === note.title}
                      onPress={() => onSelectNote(note)}
                    />
                  );
                })}
              </ScrollView>
            </View>
          ) : hasOtherNotes ? (
            <Text variant="labelSm" color={colors.textMuted}>
              Only text (.txt) notes can be loaded here. For PDFs or photos, paste the text below.
            </Text>
          ) : null}

          <View style={styles.voiceRow}>
            <Text variant="labelSm" color={colors.textMuted} style={styles.flex}>
              {voice.state === 'recording'
                ? `Recording ${voice.timer} of ${Math.floor(MAX_RECORDING_SECONDS / 60)}:${pad2(MAX_RECORDING_SECONDS % 60)}. Tap stop when done.`
                : voice.state === 'transcribing'
                  ? 'Turning your recording into text…'
                  : 'Speak a note. The audio is sent to our AI service to transcribe.'}
            </Text>
            <MicButton state={voice.state} timer={voice.timer} onPress={voice.toggle} />
          </View>

          <View>
            <TextInput
              style={[styles.textArea, inputStyle]}
              value={content}
              onChangeText={onContentChange}
              placeholder={PLACEHOLDER}
              placeholderTextColor={colors.textMuted}
              multiline
              autoCapitalize="sentences"
              accessibilityLabel="Study material text"
              maxLength={SUMMARY_CONTENT_MAX}
            />
            <Text variant="labelSm" color={colors.textMuted} style={styles.count}>
              {content.trim().length.toLocaleString()} / {SUMMARY_CONTENT_MAX.toLocaleString()}
            </Text>
          </View>

          <View style={styles.field}>
            <View style={styles.label}>
              <Ionicons name="pricetag-outline" size={15} color={colors.textMuted} />
              <Text variant="labelSm" color={colors.textBody}>
                Title (optional)
              </Text>
            </View>
            <TextInput
              style={[styles.input, inputStyle]}
              value={title}
              onChangeText={onTitleChange}
              placeholder="e.g., Lecture 8: Consensus Protocols"
              placeholderTextColor={colors.textMuted}
              maxLength={SUMMARY_TITLE_MAX}
              autoCapitalize="words"
              accessibilityLabel="Summary title"
            />
          </View>

          <View style={styles.field}>
            <View style={styles.label}>
              <Ionicons name="options-outline" size={15} color={colors.textMuted} />
              <Text variant="labelSm" color={colors.textBody}>
                Style
              </Text>
            </View>
            <SegmentedControl value={style} onChange={onStyleChange} options={STYLES} />
            <Text variant="labelSm" color={colors.textMuted}>
              {STYLE_HINT[style]}
            </Text>
          </View>

          <Button label="Generate summary" icon="sparkles" onPress={onGenerate} />
        </Card>
      </FadeInView>

      <FadeInView delay={90}>
        <Card style={styles.note}>
          <Ionicons name="shield-checkmark-outline" size={18} color={colors.aiAccent} />
          <Text variant="bodySm" color={colors.textBody} style={styles.flex}>
            Only the text you enter is sent to the StudyGenius AI server. AI can make mistakes, so check
            the summary against your notes.
          </Text>
        </Card>
      </FadeInView>

      <ConfirmDialog
        visible={voice.permissionBlocked}
        icon="mic-off-outline"
        title="Turn on microphone access"
        message={
          Platform.OS === 'ios'
            ? 'StudyGenius AI needs the microphone to hear your notes. Open Settings, tap Microphone and switch it on.'
            : 'StudyGenius AI needs the microphone to hear your notes. Open Settings, tap Permissions, then Microphone, then choose "Allow only while using the app".'
        }
        confirmLabel="Open Settings"
        cancelLabel="Not now"
        onConfirm={voice.openSettings}
        onCancel={voice.closePermission}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  card: { gap: 16 },
  flex: { flex: 1 },
  field: { gap: 8 },
  label: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  chips: { gap: 8, paddingRight: 8 },
  voiceRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mic: { minHeight: 42, borderRadius: 21, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  textArea: {
    minHeight: 170,
    maxHeight: 340,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    fontSize: 15,
    lineHeight: 22,
    textAlignVertical: 'top',
  },
  count: { textAlign: 'right', marginTop: 6 },
  input: { height: 48, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1, fontSize: 15 },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
});

export default SummaryInput;
