import { useCallback, useEffect, useState } from 'react';
import { BackHandler, Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../src/components/Text';
import { Button } from '../../src/components/Button';
import { Screen } from '../../src/components/Screen';
import { IconButton } from '../../src/components/IconButton';
import { ConfirmDialog } from '../../src/components/ConfirmDialog';
import { SummaryInput } from '../../src/features/summary/SummaryInput';
import { SummaryResult } from '../../src/features/summary/SummaryResult';
import { SummaryLoading } from '../../src/features/summary/SummaryLoading';
import { SavedSummaries } from '../../src/features/summary/SavedSummaries';
import { summaryToText } from '../../src/features/summary/summaryText';
import { useVoiceInput } from '../../src/hooks/useVoiceInput';
import { useTheme } from '../../src/theme/ThemeProvider';
import { useAiStore } from '../../src/stores/aiStore';
import { useAuthStore } from '../../src/stores/authStore';
import { useNotesStore } from '../../src/stores/notesStore';
import { useProfileSettingsStore } from '../../src/stores/profileSettingsStore';
import { useToast } from '../../src/components/Toast';
import { SUMMARY_CONTENT_MAX, validateSummaryInput } from '../../src/services/api/summary';

const isTextNote = (note) => note.fileType === 'text/plain' || note.title?.toLowerCase().endsWith('.txt');
const FILE_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);
const MAX_FILES = 5;
const noteKey = (note) => note.id ?? note.noteId;

export default function SummaryScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { showToast } = useToast();
  const user = useAuthStore((state) => state.user);
  const notes = useNotesStore((state) => state.notes);
  const loadNotes = useNotesStore((state) => state.load);
  const preferredStyle = useProfileSettingsStore((state) => state.summaryStyle);
  const preferencesLoaded = useProfileSettingsStore((state) => state.loaded);
  const preferencesOwnerUid = useProfileSettingsStore((state) => state.ownerUid);
  const loadPreferences = useProfileSettingsStore((state) => state.load);
  const {
    summary,
    style: summaryStyle,
    lastInput,
    status,
    error,
    saving,
    savedSummaryId,
    savedSummaries,
    savedStatus,
    generateSummary,
    saveSummary,
    loadSummaries,
    selectSavedSummary,
    deleteSavedSummary,
    clear,
    retry,
  } = useAiStore();
  const { title: noteTitle, content: noteContent } = useLocalSearchParams();

  const [content, setContent] = useState(typeof noteContent === 'string' ? noteContent : '');
  const [title, setTitle] = useState(typeof noteTitle === 'string' ? noteTitle : '');
  const [styleOverride, setStyleOverride] = useState(null);
  const [loadingNoteId, setLoadingNoteId] = useState(null);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [discardVisible, setDiscardVisible] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const style = styleOverride ?? (preferencesLoaded && preferencesOwnerUid === user?.uid ? preferredStyle : 'concise');
  const pickable = notes.filter((n) => n.downloadUrl && (isTextNote(n) || FILE_TYPES.has(n.fileType)));
  const inForm = status === 'idle' && !summary;

  useEffect(() => {
    if (typeof noteTitle === 'string' && noteTitle) setTitle(noteTitle);
    if (typeof noteContent === 'string' && noteContent) setContent(noteContent);
  }, [noteTitle, noteContent]);

  useEffect(() => {
    if (!user?.uid) return;
    loadPreferences(user.uid);
    loadSummaries(user.uid);
    loadNotes(user.uid);
  }, [user?.uid, loadPreferences, loadSummaries, loadNotes]);

  const onTranscript = useCallback(
    (transcript) => {
      setContent((current) => {
        const existing = current.trimEnd();
        return `${existing}${existing ? '\n\n' : ''}${transcript}`.slice(0, SUMMARY_CONTENT_MAX);
      });
    },
    [],
  );
  const onVoiceError = useCallback(
    ({ title: errorTitle, message }) => showToast({ tone: 'error', title: errorTitle, message, duration: 6000 }),
    [showToast],
  );
  const voice = useVoiceInput({ onTranscript, onError: onVoiceError });
  const voiceControls = {
    ...voice,
    toggle: () => {
      if (voice.state === 'idle' && content.length >= SUMMARY_CONTENT_MAX) {
        showToast({ tone: 'error', title: 'Study material is full', message: 'Remove some text before dictating more.' });
        return Promise.resolve();
      }
      return voice.toggle();
    },
  };

  const handleSelectNote = async (note) => {
    if (!isTextNote(note)) {
      const id = noteKey(note);
      if (selectedFiles.some((f) => f.id === id)) {
        setSelectedFiles((prev) => prev.filter((f) => f.id !== id));
      } else if (selectedFiles.length >= MAX_FILES) {
        showToast({ tone: 'info', title: 'File limit reached', message: `You can use up to ${MAX_FILES} files.` });
      } else {
        setSelectedFiles((prev) => [...prev, { id, url: note.downloadUrl, fileType: note.fileType, name: note.title || 'Study file' }]);
      }
      return;
    }
    setTitle(note.title || '');
    const id = noteKey(note);
    setLoadingNoteId(id);
    try {
      const res = await fetch(note.downloadUrl);
      if (!res.ok) throw new Error('Could not load note text.');
      setContent((await res.text()).slice(0, SUMMARY_CONTENT_MAX));
    } catch (_err) {
      showToast({ tone: 'error', title: 'Could not load the note', message: 'Check your connection, or paste the text below.' });
    } finally {
      setLoadingNoteId(null);
    }
  };

  const run = async (input) => {
    try {
      await generateSummary(input);
    } catch (_e) {}
  };

  const handleGenerate = () => {
    Keyboard.dismiss();
    const check = validateSummaryInput({ content, title, style, files: selectedFiles });
    if (!check.valid) {
      showToast({ tone: 'error', title: 'Check your input', message: check.error });
      return;
    }
    run({ content: content.trim(), files: selectedFiles, title: title.trim() || undefined, style });
  };

  const handleOtherStyle = (next) => {
    setStyleOverride(next);
    if (lastInput) run({ ...lastInput, style: next });
  };

  const handleSave = async () => {
    try {
      const res = await saveSummary();
      if (res) showToast({ tone: 'success', title: 'Saved', message: `Summary "${res.title}" saved to your library.` });
    } catch (e) {
      showToast({ tone: 'error', title: 'Save failed', message: e?.message || 'Could not save summary.' });
    }
  };

  const handleNew = () => {
    clear();
    setContent('');
    setTitle('');
    setSelectedFiles([]);
  };

  const confirmDelete = async () => {
    const item = deleteTarget;
    setDeleteTarget(null);
    if (!item) return;
    await deleteSavedSummary(item.id ?? item.summaryId);
    showToast({ tone: 'success', title: 'Deleted', message: 'Saved summary removed.' });
  };

  const handleQuiz = () =>
    router.push({ pathname: '/quiz', params: { topic: summary.title, content: summaryToText(summary).slice(0, 50000) } });

  const goBack = useCallback(() => {
    if (inForm) router.back();
    else if (status === 'success' && summary && !savedSummaryId) setDiscardVisible(true);
    else clear();
  }, [inForm, status, summary, savedSummaryId, router, clear]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (inForm) return false;
      goBack();
      return true;
    });
    return () => sub.remove();
  }, [inForm, goBack]);

  let body;
  if (status === 'loading') {
    body = <SummaryLoading onCancel={clear} />;
  } else if (status === 'error') {
    body = (
      <View style={styles.center}>
        <Ionicons name="alert-circle-outline" size={48} color={colors.danger} />
        <Text variant="title" color={colors.danger}>
          Couldn&apos;t generate summary
        </Text>
        <Text variant="body" color={colors.textBody} style={styles.centerText}>
          {error}
        </Text>
        <View style={styles.row}>
          <Button variant="secondary" label="Edit content" fullWidth={false} onPress={clear} />
          <Button label="Try again" icon="refresh" fullWidth={false} onPress={() => retry().catch(() => {})} />
        </View>
      </View>
    );
  } else if (summary) {
    body = (
      <SummaryResult
        summary={summary}
        style={summaryStyle}
        saved={Boolean(savedSummaryId)}
        saving={saving}
        onSave={handleSave}
        onNew={handleNew}
        onQuiz={handleQuiz}
        onOtherStyle={handleOtherStyle}
      />
    );
  } else {
    body = (
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <SummaryInput
            content={content}
            onContentChange={setContent}
            title={title}
            onTitleChange={setTitle}
            style={style}
            onStyleChange={setStyleOverride}
            notes={pickable}
            selectedIds={selectedFiles.map((f) => f.id)}
            loadingNoteId={loadingNoteId}
            onSelectNote={handleSelectNote}
            voice={voiceControls}
            onGenerate={handleGenerate}
          />
          <SavedSummaries
            items={savedSummaries}
            status={savedStatus}
            onOpen={selectSavedSummary}
            onDelete={setDeleteTarget}
            onRetry={() => user?.uid && loadSummaries(user.uid)}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={styles.topBar}>
        <IconButton name="arrow-back" onPress={goBack} label="Go back" />
        <Text variant="headlineSm" color={colors.textHeading} style={styles.flex}>
          AI Summary
        </Text>
      </View>
      {body}
      <ConfirmDialog
        visible={discardVisible}
        icon="trash-outline"
        tone="danger"
        title="Discard this summary?"
        message="It isn't saved yet. Save it first to keep it."
        confirmLabel="Discard"
        cancelLabel="Keep it"
        onConfirm={() => {
          setDiscardVisible(false);
          clear();
        }}
        onCancel={() => setDiscardVisible(false)}
      />
      <ConfirmDialog
        visible={Boolean(deleteTarget)}
        icon="trash-outline"
        tone="danger"
        title="Delete saved summary?"
        message={deleteTarget ? `"${deleteTarget.title || 'Saved summary'}" will be removed.` : ''}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  content: { paddingHorizontal: 16, paddingBottom: 24, gap: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 },
  centerText: { textAlign: 'center', maxWidth: 300 },
  row: { flexDirection: 'row', gap: 12, marginTop: 4 },
});
