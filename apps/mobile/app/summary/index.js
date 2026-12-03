import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  TextInput,
  Keyboard,
  ActivityIndicator,
  Pressable,
  Platform,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';

import { Text } from '../../src/components/Text';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { Chip } from '../../src/components/Chip';
import { Screen } from '../../src/components/Screen';
import { IconButton } from '../../src/components/IconButton';
import { KeyPointCard } from '../../src/features/summary/KeyPointCard';
import { useTheme } from '../../src/theme/ThemeProvider';
import { useAiStore } from '../../src/stores/aiStore';
import { useAuthStore } from '../../src/stores/authStore';
import { useNotesStore } from '../../src/stores/notesStore';
import { useProfileSettingsStore } from '../../src/stores/profileSettingsStore';
import { useToast } from '../../src/components/Toast';
import { transcribeRecording } from '../../src/services/api/transcription';
import {
  SUMMARY_CONTENT_MAX,
  SUMMARY_TITLE_MAX,
  validateSummaryInput,
} from '../../src/services/api/summary';

const PLACEHOLDER_CONTENT =
  'Paste your study notes, lecture text, or any text you want summarized here...\n\n' +
  'Example: "Raft is a consensus algorithm that ensures consistency across distributed nodes. ' +
  'It uses leader election with randomized timeouts (150-300ms) to prevent split votes. ' +
  'Log replication uses majority quorum (N/2+1) to commit entries before applying to the state machine."';

const MAX_RECORDING_SECONDS = 90;
const VOICE_RECORDING_OPTIONS = {
  extension: '.m4a',
  sampleRate: 16000,
  numberOfChannels: 1,
  bitRate: 32000,
  android: { extension: '.m4a', outputFormat: 'mpeg4', audioEncoder: 'aac' },
  ios: { extension: '.m4a', outputFormat: 'aac ', audioQuality: 32 },
  web: { mimeType: 'audio/webm', bitsPerSecond: 32000 },
};

export default function SummaryScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { colors } = theme;
  const { showToast } = useToast();
  const recorder = useAudioRecorder(VOICE_RECORDING_OPTIONS);
  const recorderState = useAudioRecorderState(recorder, 300);
  const { user } = useAuthStore();
  const { notes, load: loadNotes } = useNotesStore();
  const preferredStyle = useProfileSettingsStore((state) => state.summaryStyle);
  const preferencesLoaded = useProfileSettingsStore((state) => state.loaded);
  const preferencesOwnerUid = useProfileSettingsStore((state) => state.ownerUid);
  const loadPreferences = useProfileSettingsStore((state) => state.load);
  const {
    summary,
    status,
    error,
    saving,
    savedSummaryId,
    savedSummaries,
    generateSummary,
    saveSummary,
    loadSummaries,
    selectSavedSummary,
    deleteSavedSummary,
    clear,
    retry,
  } = useAiStore();
  const { title: noteTitle, content: noteContent } = useLocalSearchParams();

  const [inputContent, setInputContent] = useState(
    typeof noteContent === 'string' ? noteContent : '',
  );
  const [inputTitle, setInputTitle] = useState(typeof noteTitle === 'string' ? noteTitle : '');
  const [styleOverride, setStyleOverride] = useState(null);
  const [voiceState, setVoiceState] = useState('idle');
  const recordingObservedRef = useRef(false);
  const transcriptionActiveRef = useRef(false);
  const voiceSeconds = Math.floor((recorderState.durationMillis || 0) / 1000);
  const voiceTimer = `${Math.floor(voiceSeconds / 60)}:${String(voiceSeconds % 60).padStart(2, '0')}`;
  const style =
    styleOverride ??
    (preferencesLoaded && preferencesOwnerUid === user?.uid ? preferredStyle : 'concise');
  const [loadingNoteId, setLoadingNoteId] = useState(null);

  const [prevParams, setPrevParams] = useState({ noteTitle, noteContent });
  if (noteTitle !== prevParams.noteTitle || noteContent !== prevParams.noteContent) {
    setPrevParams({ noteTitle, noteContent });
    if (typeof noteTitle === 'string' && noteTitle) {
      setInputTitle(noteTitle);
    }
    if (typeof noteContent === 'string' && noteContent) {
      setInputContent(noteContent);
    }
  }

  useEffect(() => {
    if (user?.uid) {
      loadPreferences(user.uid);
      loadSummaries(user.uid);
      if (notes.length === 0) {
        loadNotes(user.uid);
      }
    }
  }, [user?.uid, loadPreferences, loadSummaries, loadNotes, notes.length]);

  const finishVoiceRecording = useCallback(async () => {
    if (transcriptionActiveRef.current) return;
    transcriptionActiveRef.current = true;
    setVoiceState('transcribing');
    try {
      if (recorder.isRecording) await recorder.stop();
      const transcript = await transcribeRecording({
        uri: recorder.uri,
        mimeType: Platform.OS === 'web' ? 'audio/webm' : 'audio/mp4',
        language: Intl.DateTimeFormat().resolvedOptions().locale,
      });
      setInputContent((current) => {
        const existing = current.trimEnd();
        const addition = `${existing ? '\n\n' : ''}${transcript}`;
        return `${existing}${addition}`.slice(0, SUMMARY_CONTENT_MAX);
      });
      showToast({ tone: 'success', title: 'Speech transcribed', message: 'The transcript was added to Study Material.' });
    } catch (error) {
      showToast({
        tone: 'error',
        title: 'Could not transcribe speech',
        message: error?.message || 'Try recording again.',
        duration: 6000,
      });
    } finally {
      transcriptionActiveRef.current = false;
      recordingObservedRef.current = false;
      setVoiceState('idle');
    }
  }, [recorder, showToast]);

  const handleVoiceInput = useCallback(async () => {
    if (voiceState === 'recording') {
      await finishVoiceRecording();
      return;
    }
    if (voiceState !== 'idle') return;
    if (inputContent.length >= SUMMARY_CONTENT_MAX) {
      showToast({ tone: 'error', title: 'Study material is full', message: 'Remove some text before dictating more.' });
      return;
    }

    setVoiceState('starting');
    Keyboard.dismiss();
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        throw new Error('Allow microphone access to record study material.');
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recordingObservedRef.current = false;
      recorder.record({ forDuration: MAX_RECORDING_SECONDS });
      setVoiceState('recording');
    } catch (error) {
      setVoiceState('idle');
      showToast({
        tone: 'error',
        title: 'Microphone unavailable',
        message: error?.message || 'Could not start recording.',
        duration: 6000,
      });
    }
  }, [voiceState, inputContent, recorder, showToast, finishVoiceRecording]);

  useEffect(() => {
    if (recorderState.isRecording) {
      recordingObservedRef.current = true;
      return;
    }
    if (voiceState === 'recording' && recordingObservedRef.current) {
      finishVoiceRecording();
    }
  }, [recorderState.isRecording, voiceState, finishVoiceRecording]);

  useEffect(() => () => {
    if (recorder.isRecording) recorder.stop().catch(() => {});
  }, [recorder]);

  const handleSelectNote = useCallback(
    async (note) => {
      setInputTitle(note.title || '');
      const isText = note.fileType === 'text/plain' || note.title?.toLowerCase().endsWith('.txt');
      if (isText && note.downloadUrl) {
        setLoadingNoteId(note.id ?? note.noteId);
        try {
          const res = await fetch(note.downloadUrl);
          if (!res.ok) {
            throw new Error('Could not load note text.');
          }
          const text = await res.text();
          setInputContent(text.slice(0, SUMMARY_CONTENT_MAX));
          showToast({
            tone: 'success',
            title: 'Note loaded',
            message: `Loaded text from "${note.title}".`,
          });
        } catch (_err) {
          showToast({
            tone: 'info',
            title: 'Selected note',
            message: 'Title filled in. Paste the note text below to summarize.',
          });
        } finally {
          setLoadingNoteId(null);
        }
      } else {
        showToast({
          tone: 'info',
          title: 'Selected note',
          message: 'Title filled in. Paste the relevant text below to summarize.',
        });
      }
    },
    [showToast],
  );

  const handleGenerate = useCallback(async () => {
    Keyboard.dismiss();
    const check = validateSummaryInput({ content: inputContent, title: inputTitle, style });
    if (!check.valid) {
      showToast({ tone: 'error', title: 'Check your input', message: check.error });
      return;
    }
    try {
      await generateSummary({
        content: inputContent.trim(),
        title: inputTitle.trim() || undefined,
        style,
      });
      showToast({
        tone: 'success',
        title: 'Summary ready',
        message: 'Your AI summary has been generated.',
      });
    } catch (_e) {
      // Error state is rendered on screen
    }
  }, [inputContent, inputTitle, style, generateSummary, showToast]);

  const handleClear = useCallback(() => {
    clear();
    setInputContent('');
    setInputTitle('');
    showToast({ tone: 'info', title: 'Cleared', message: 'Start a new summary.' });
  }, [clear, showToast]);

  const handleRetry = useCallback(async () => {
    try {
      await retry();
    } catch (_e) {
      // Error state is rendered on screen
    }
  }, [retry]);

  const handleDeleteSaved = useCallback(
    async (summaryId) => {
      try {
        await deleteSavedSummary(summaryId);
        showToast({ tone: 'success', title: 'Deleted', message: 'Saved summary removed.' });
      } catch (e) {
        showToast({
          tone: 'error',
          title: 'Delete failed',
          message: e?.message || 'Could not delete summary.',
        });
      }
    },
    [deleteSavedSummary, showToast],
  );

  const renderTopBar = () => (
    <View style={styles.topBar}>
      <IconButton name="arrow-back" onPress={() => router.back()} label="Go back" />
      <Text variant="headlineSm" color={colors.textHeading} style={styles.flex}>
        AI Summary
      </Text>
      <IconButton
        name="person"
        variant="primary"
        label="Profile"
        onPress={() => router.push('/(tabs)/profile')}
      />
    </View>
  );

  // Empty state: no summary yet, show input form
  if (status === 'idle' && !summary) {
    return (
      <Screen edges={['top']}>
        {renderTopBar()}

        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {notes.length > 0 ? (
            <View style={styles.libraryPicker}>
              <Text variant="labelSm" color={colors.textMuted}>
                Select a note from Library (optional)
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.noteChips}
              >
                {notes.slice(0, 10).map((note) => {
                  const id = note.id ?? note.noteId;
                  return (
                    <Chip
                      key={id}
                      label={loadingNoteId === id ? 'Loading...' : note.title || 'Untitled'}
                      active={inputTitle === note.title}
                      onPress={() => handleSelectNote(note)}
                    />
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          <Card style={styles.inputCard}>
            <Text variant="title" color={colors.textHeading} style={styles.inputTitle}>
              Study Material
            </Text>
            <Text variant="bodySm" color={colors.textMuted} style={styles.inputHint}>
              Paste notes, lecture text, or any content you want summarized.
            </Text>

            <View style={styles.voiceRow}>
              <View style={styles.voiceHintWrap}>
                <Text variant="labelSm" color={colors.textMuted}>
                  {voiceState === 'recording'
                    ? `Recording ${voiceTimer} / 1:30. Tap stop when you finish.`
                    : voiceState === 'transcribing'
                      ? 'AI is turning your recording into text…'
                      : 'Speak a note, then stop to add it here.'}
                </Text>
                <Text variant="labelXs" color={colors.textMuted}>
                  Audio is sent to our AI service for transcription.
                </Text>
              </View>
              <Pressable
                onPress={handleVoiceInput}
                disabled={voiceState === 'starting' || voiceState === 'transcribing'}
                accessibilityRole="button"
                accessibilityLabel={voiceState === 'recording' ? 'Stop and transcribe' : 'Record study material'}
                accessibilityState={{ disabled: voiceState === 'starting' || voiceState === 'transcribing' }}
                style={({ pressed }) => [
                  styles.voiceButton,
                  {
                    backgroundColor: voiceState === 'recording' ? colors.dangerSoft : colors.primarySoft,
                    opacity: voiceState === 'starting' || voiceState === 'transcribing' ? 0.62 : pressed ? 0.78 : 1,
                  },
                ]}
              >
                {voiceState === 'transcribing' ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <Ionicons
                    name={voiceState === 'recording' ? 'stop-circle-outline' : 'mic-outline'}
                    size={18}
                    color={voiceState === 'recording' ? colors.danger : colors.primary}
                  />
                )}
                <Text variant="labelSm" color={voiceState === 'recording' ? colors.danger : colors.primary}>
                  {voiceState === 'starting'
                    ? 'Starting…'
                    : voiceState === 'transcribing'
                      ? 'Transcribing…'
                      : voiceState === 'recording' ? 'Stop & write' : 'Speak'}
                </Text>
              </Pressable>
            </View>

            <TextInput
              style={[
                styles.textArea,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  color: colors.textHeading,
                },
              ]}
              value={inputContent}
              onChangeText={setInputContent}
              placeholder={PLACEHOLDER_CONTENT}
              placeholderTextColor={colors.textMuted}
              multiline
              autoCapitalize="sentences"
              accessibilityLabel="Study material text"
              maxLength={SUMMARY_CONTENT_MAX}
            />
            <Text variant="labelSm" color={colors.textMuted} style={styles.charCount}>
              {inputContent.trim().length.toLocaleString()} / {SUMMARY_CONTENT_MAX.toLocaleString()}{' '}
              characters
            </Text>

            <View style={styles.titleRow}>
              <Text variant="labelSm" color={colors.textBody} style={styles.titleLabel}>
                Title (optional)
              </Text>
              <TextInput
                style={[
                  styles.titleInput,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    color: colors.textHeading,
                  },
                ]}
                value={inputTitle}
                onChangeText={setInputTitle}
                placeholder="e.g., Lecture 8: Consensus Protocols"
                placeholderTextColor={colors.textMuted}
                maxLength={SUMMARY_TITLE_MAX}
                autoCapitalize="words"
                accessibilityLabel="Summary title"
              />
            </View>

            <View style={styles.styleRow}>
              <Text variant="labelSm" color={colors.textBody}>
                Style
              </Text>
              <View style={styles.styleSegmented}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Concise summary style"
                  accessibilityState={{ selected: style === 'concise' }}
                  style={[
                    styles.styleButton,
                    { backgroundColor: style === 'concise' ? colors.primary : colors.surfaceAlt },
                  ]}
                  onPress={() => setStyleOverride('concise')}
                >
                  <Text variant="labelSm" color={style === 'concise' ? '#fff' : colors.textHeading}>
                    Concise
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Comprehensive summary style"
                  accessibilityState={{ selected: style === 'comprehensive' }}
                  style={[
                    styles.styleButton,
                    {
                      backgroundColor:
                        style === 'comprehensive' ? colors.primary : colors.surfaceAlt,
                    },
                  ]}
                  onPress={() => setStyleOverride('comprehensive')}
                >
                  <Text
                    variant="labelSm"
                    color={style === 'comprehensive' ? '#fff' : colors.textHeading}
                  >
                    Comprehensive
                  </Text>
                </Pressable>
              </View>
            </View>

            <Button
              label="Generate Summary"
              icon="sparkles"
              loading={status === 'loading'}
              onPress={handleGenerate}
            />
          </Card>

          <Card style={styles.noteCard}>
            <Text variant="labelSm" color={colors.aiAccent} style={styles.aiNoteLabel}>
              AI-generated content & privacy
            </Text>
            <Text variant="bodySm" color={colors.textBody}>
              Only the text you enter above is sent to the StudyGenius AI server for summarization.
              AI-generated content may contain inaccuracies — always verify against your original
              study material.
            </Text>
          </Card>

          {savedSummaries.length > 0 ? (
            <View style={styles.savedSection}>
              <Text variant="title" color={colors.textHeading}>
                Saved Summaries
              </Text>
              {savedSummaries.map((item) => {
                const itemId = item.id ?? item.summaryId;
                const keyPointsCount = item.summaryData?.keyPoints?.length ?? 0;
                return (
                  <Card
                    key={itemId}
                    style={styles.savedCard}
                    onPress={() => selectSavedSummary(item)}
                  >
                    <View style={styles.savedRow}>
                      <View style={[styles.savedIcon, { backgroundColor: colors.aiAccentSoft }]}>
                        <Ionicons name="reader-outline" size={18} color={colors.aiAccent} />
                      </View>
                      <View style={styles.flex}>
                        <Text variant="title" color={colors.textHeading} numberOfLines={1}>
                          {item.title || item.summaryData?.title || 'Saved Summary'}
                        </Text>
                        <Text variant="labelSm" color={colors.textMuted}>
                          {keyPointsCount} key concepts
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => handleDeleteSaved(itemId)}
                        hitSlop={12}
                        accessibilityRole="button"
                        accessibilityLabel={`Delete ${item.title || 'saved summary'}`}
                      >
                        <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
                      </Pressable>
                    </View>
                  </Card>
                );
              })}
            </View>
          ) : null}
        </ScrollView>
      </Screen>
    );
  }

  // Loading state
  if (status === 'loading') {
    return (
      <Screen edges={['top']}>
        {renderTopBar()}

        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text variant="body" color={colors.textMuted} style={styles.loadingText}>
            Generating your summary...
          </Text>
        </View>
      </Screen>
    );
  }

  // Error state
  if (status === 'error') {
    return (
      <Screen edges={['top']}>
        {renderTopBar()}

        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={48} color={colors.danger} />
          <Text variant="title" color={colors.danger} style={styles.errorTitle}>
            Couldn&apos;t generate summary
          </Text>
          <Text variant="body" color={colors.textBody} style={styles.errorText}>
            {error}
          </Text>
          <View style={styles.errorActions}>
            <Button
              variant="secondary"
              label="Edit Content"
              fullWidth={false}
              onPress={() => clear()}
            />
            <Button label="Try Again" icon="refresh" fullWidth={false} onPress={handleRetry} />
          </View>
        </View>
      </Screen>
    );
  }

  // Success state: render the summary
  const s = summary;

  return (
    <Screen edges={['top']}>
      {renderTopBar()}

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* AI-generated badge header */}
        <Card style={[{ backgroundColor: colors.aiAccentSoft }, styles.aiBadgeCard]}>
          <View style={styles.aiBadgeRow}>
            <Ionicons name="sparkles" size={18} color={colors.aiAccent} />
            <Text variant="labelSm" color={colors.aiAccent} style={styles.aiBadgeText}>
              AI-generated — verify against your notes
            </Text>
          </View>
        </Card>

        {/* Summary header with title */}
        <View style={styles.headerBlock}>
          <Text variant="headlineSm" color={colors.textHeading}>
            {s.title}
          </Text>
          <Text variant="labelSm" color={colors.textMuted}>
            Style: {style.charAt(0).toUpperCase() + style.slice(1)}
          </Text>
        </View>

        {/* Executive Summary */}
        <Card style={styles.summaryCard}>
          <Text variant="title" color={colors.textHeading} style={styles.sectionTitle}>
            Executive Summary
          </Text>
          <Text variant="body" color={colors.textBody} style={styles.execText}>
            {s.executiveSummary}
          </Text>
        </Card>

        {/* Key Points */}
        <View style={styles.keyHead}>
          <Text variant="headlineSm" color={colors.textHeading}>
            ♦ Key Concepts
          </Text>
          <Text variant="labelSm" color={colors.textMuted}>
            {s.keyPoints.length} points
          </Text>
        </View>

        {s.keyPoints.map((p, idx) => (
          <KeyPointCard key={p.n ?? idx} point={p} />
        ))}

        {/* Definition */}
        {s.definition ? (
          <Card style={[{ backgroundColor: colors.aiHighlightSoft }, styles.defCard]}>
            <Text variant="labelSm" color={colors.aiHighlight} style={styles.defLabel}>
              Highlighted Definition
            </Text>
            <Text variant="title" color={colors.textHeading}>
              {s.definition.term}
            </Text>
            <Text variant="body" color={colors.textBody}>
              {s.definition.body}
            </Text>
          </Card>
        ) : null}
      </ScrollView>

      <View
        style={[
          styles.footer,
          { backgroundColor: colors.background, borderTopColor: colors.border },
        ]}
      >
        <Button
          label="Generate AI Quiz"
          icon="help-circle-outline"
          onPress={() => router.push('/quiz')}
        />
        <View style={styles.footerRow}>
          <Button
            label={savedSummaryId ? 'Saved' : 'Save Summary'}
            variant="secondary"
            icon={savedSummaryId ? 'checkmark-circle-outline' : 'bookmark-outline'}
            loading={saving}
            disabled={saving || Boolean(savedSummaryId)}
            style={styles.flex}
            onPress={async () => {
              try {
                const res = await saveSummary();
                if (res) {
                  showToast({
                    tone: 'success',
                    title: 'Saved',
                    message: `Summary "${res.title}" saved to your library.`,
                  });
                }
              } catch (e) {
                showToast({
                  tone: 'error',
                  title: 'Save failed',
                  message: e?.message || 'Could not save summary.',
                });
              }
            }}
          />
          <Button
            label="New Summary"
            variant="outline"
            icon="add-outline"
            fullWidth={false}
            onPress={handleClear}
          />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  flex: { flex: 1 },
  content: { paddingHorizontal: 16, paddingBottom: 160, gap: 16 },
  libraryPicker: { gap: 8 },
  noteChips: { gap: 8, paddingRight: 8 },
  loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  loadingText: { textAlign: 'center' },
  errorContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  errorTitle: { textAlign: 'center' },
  errorText: { textAlign: 'center', maxWidth: 300 },
  errorActions: { flexDirection: 'row', gap: 12, marginTop: 8 },
  inputCard: { gap: 12 },
  inputTitle: { marginBottom: 2 },
  inputHint: { marginBottom: 4 },
  voiceRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 2 },
  voiceHintWrap: { flex: 1, gap: 2 },
  voiceButton: { minHeight: 42, borderRadius: 21, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  textArea: {
    minHeight: 180,
    maxHeight: 360,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    fontSize: 15,
    lineHeight: 22,
    textAlignVertical: 'top',
  },
  charCount: { textAlign: 'right' },
  titleRow: { gap: 8, marginTop: 4 },
  titleLabel: { marginRight: 8 },
  titleInput: {
    height: 48,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    fontSize: 15,
  },
  styleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 },
  styleSegmented: { flexDirection: 'row', gap: 8, borderRadius: 8, padding: 4 },
  styleButton: {
    minHeight: 48,
    paddingHorizontal: 16,
    justifyContent: 'center',
    borderRadius: 10,
  },
  noteCard: { gap: 6 },
  aiNoteLabel: { fontWeight: '600' },
  savedSection: { gap: 10 },
  savedCard: { padding: 12 },
  savedRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  savedIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiBadgeCard: { marginTop: -8 },
  aiBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  aiBadgeText: { flex: 1 },
  headerBlock: { gap: 4, paddingHorizontal: 4 },
  summaryCard: { gap: 8 },
  sectionTitle: { marginBottom: 4 },
  execText: { lineHeight: 22 },
  keyHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  defCard: { gap: 6 },
  defLabel: { letterSpacing: 0.6, textTransform: 'uppercase' },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 16,
    gap: 10,
    borderTopWidth: 1,
  },
  footerRow: { flexDirection: 'row', gap: 10 },
});
