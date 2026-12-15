import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../src/components/Text';
import { Button } from '../../src/components/Button';
import { Screen } from '../../src/components/Screen';
import { IconButton } from '../../src/components/IconButton';
import { ConfirmDialog } from '../../src/components/ConfirmDialog';
import { QuizInput } from '../../src/features/quiz/QuizInput';
import { QuizQuestion } from '../../src/features/quiz/QuizQuestion';
import { QuizResults } from '../../src/features/quiz/QuizResults';
import { useTheme } from '../../src/theme/ThemeProvider';
import { useQuizStore } from '../../src/stores/quizStore';
import { useNotesStore } from '../../src/stores/notesStore';
import { useAuthStore } from '../../src/stores/authStore';
import { useToast } from '../../src/components/Toast';
import { QUIZ_MAX_FILES, validateQuizInput } from '../../src/services/api/quiz';

const QUIZ_SUPPORTED_TYPES = new Set([
  'application/pdf',
  'text/plain',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const noteId = (note) => note.noteId ?? note.id;
const noteToQuizFile = (note) => ({
  id: noteId(note),
  url: note.downloadUrl,
  fileType: note.fileType,
  name: note.title || 'Study file',
});

export default function QuizScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { showToast } = useToast();
  const user = useAuthStore((state) => state.user);
  const notes = useNotesStore((state) => state.notes);
  const loadNotes = useNotesStore((state) => state.load);
  const { topic: topicParam, noteId: noteIdParam, content: contentParam } = useLocalSearchParams();

  const {
    quiz,
    title,
    status,
    error,
    currentIndex,
    selectedIndex,
    answered,
    answers,
    score,
    quizRunId,
    attemptSaveState,
    generateQuiz,
    retryGenerate,
    selectOption,
    nextQuestion,
    saveCompletedAttempt,
    retake,
    retryMissed,
    reset,
  } = useQuizStore();

  const [content, setContent] = useState(typeof contentParam === 'string' ? contentParam : '');
  const [topic, setTopic] = useState(typeof topicParam === 'string' ? topicParam : '');
  const [difficulty, setDifficulty] = useState('medium');
  const [count, setCount] = useState(5);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [leaveVisible, setLeaveVisible] = useState(false);
  const preselectedRef = useRef(false);
  const savedRunRef = useRef(null);

  const library = notes.filter((n) => n.downloadUrl && QUIZ_SUPPORTED_TYPES.has(n.fileType));
  const finished = Boolean(quiz && answered && currentIndex === quiz.questions.length - 1);
  const inForm = status === 'idle' && !quiz;
  const inProgress = Boolean(quiz) && status !== 'loading' && !finished;

  useEffect(() => {
    if (user?.uid) loadNotes(user.uid);
  }, [user?.uid, loadNotes]);

  // Arriving from Home/Library with a topic or note starts a fresh quiz, not an old result.
  useEffect(() => {
    if (typeof topicParam === 'string' || typeof noteIdParam === 'string' || typeof contentParam === 'string') {
      if (useQuizStore.getState().status !== 'loading') reset();
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Opened with a note: start with that note selected.
  useEffect(() => {
    if (preselectedRef.current || typeof noteIdParam !== 'string') return;
    const note = library.find((n) => noteId(n) === noteIdParam);
    if (!note) return;
    preselectedRef.current = true;
    setSelectedFiles([noteToQuizFile(note)]);
  }, [noteIdParam, library]); // eslint-disable-line react-hooks/exhaustive-deps

  const saveAttempt = useCallback(() => {
    if (!user?.uid) return;
    saveCompletedAttempt(user.uid)
      .then((attempt) => {
        if (!attempt) return;
        showToast(
          attempt.pendingSync
            ? { tone: 'info', title: 'Result saved on this device', message: 'It will sync to your account when the connection returns.' }
            : { tone: 'success', title: 'Quiz result saved', message: 'Your score is now included in Progress.' },
        );
      })
      .catch((e) => showToast({ tone: 'error', title: 'Result not saved', message: e?.message || 'Try again from your results.' }));
  }, [user?.uid, saveCompletedAttempt, showToast]);

  useEffect(() => {
    if (!finished || !quizRunId || savedRunRef.current === quizRunId) return;
    savedRunRef.current = quizRunId;
    saveAttempt();
  }, [finished, quizRunId, saveAttempt]);

  const handleGenerate = async () => {
    Keyboard.dismiss();
    const hasContent = content.trim().length > 0;
    if (!hasContent && selectedFiles.length === 0) {
      showToast({
        tone: 'error',
        title: 'Add study material',
        message: topic.trim()
          ? `Paste notes or pick a file to quiz you on "${topic.trim()}".`
          : 'Paste some notes or pick a file from your library.',
      });
      return;
    }
    const check = validateQuizInput({ content, topic, difficulty, count, files: selectedFiles });
    if (!check.valid) {
      showToast({ tone: 'error', title: 'Check your input', message: check.error });
      return;
    }
    try {
      const result = await generateQuiz({
        content: hasContent ? content.trim() : undefined,
        files: selectedFiles,
        topic: topic.trim() || undefined,
        difficulty,
        count,
      });
      if (result) showToast({ tone: 'success', title: 'Quiz ready', message: 'Your AI quiz has been generated.' });
    } catch (_e) {
      // The error screen shows the message.
    }
  };

  const handleToggleFile = (note) => {
    const id = noteId(note);
    if (selectedFiles.some((f) => f.id === id)) {
      setSelectedFiles((prev) => prev.filter((f) => f.id !== id));
    } else if (selectedFiles.length >= QUIZ_MAX_FILES) {
      showToast({ tone: 'info', title: 'File limit reached', message: `You can use up to ${QUIZ_MAX_FILES} files per quiz.` });
    } else {
      setSelectedFiles((prev) => [...prev, noteToQuizFile(note)]);
    }
  };

  const newQuiz = () => {
    reset();
    setContent('');
    setTopic('');
    setDifficulty('medium');
    setCount(5);
    setSelectedFiles([]);
  };

  // Back: leave the page from the form; otherwise return to the form (asking first mid-quiz).
  const goBack = useCallback(() => {
    if (inForm) router.back();
    else if (inProgress && !finished && status === 'success' && (answers.length > 0 || currentIndex > 0)) setLeaveVisible(true);
    else reset();
  }, [inForm, inProgress, finished, status, answers.length, currentIndex, router, reset]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (inForm) return false;
      goBack();
      return true;
    });
    return () => sub.remove();
  }, [inForm, goBack]);

  const topBar = (
    <View style={styles.topBar}>
      <IconButton name="arrow-back" onPress={goBack} label="Go back" />
      <Text variant="headlineSm" color={colors.textHeading} style={styles.flex}>
        AI Quiz
      </Text>
    </View>
  );

  let body;
  if (status === 'loading') {
    body = (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text variant="title" color={colors.textHeading}>
          Writing your quiz…
        </Text>
        <Text variant="bodySm" color={colors.textMuted} style={styles.centerText}>
          This can take up to 30 seconds.
        </Text>
        <Button label="Cancel" variant="outline" fullWidth={false} onPress={reset} />
      </View>
    );
  } else if (status === 'error') {
    body = (
      <View style={styles.center}>
        <Ionicons name="alert-circle-outline" size={48} color={colors.danger} />
        <Text variant="title" color={colors.danger}>
          Couldn&apos;t generate quiz
        </Text>
        <Text variant="body" color={colors.textBody} style={styles.centerText}>
          {error}
        </Text>
        <View style={styles.row}>
          <Button variant="secondary" label="Edit content" fullWidth={false} onPress={reset} />
          <Button label="Try again" icon="refresh" fullWidth={false} onPress={() => retryGenerate().catch(() => {})} />
        </View>
      </View>
    );
  } else if (quiz && finished) {
    body = (
      <QuizResults
        quiz={quiz}
        title={title}
        answers={answers}
        score={score}
        saveState={attemptSaveState}
        onRetrySave={saveAttempt}
        onRetake={retake}
        onRetryMissed={retryMissed}
        onNew={newQuiz}
      />
    );
  } else if (quiz) {
    body = (
      <QuizQuestion
        quiz={quiz}
        title={title}
        index={currentIndex}
        selectedIndex={selectedIndex}
        answered={answered}
        score={score}
        onSelect={selectOption}
        onNext={nextQuestion}
      />
    );
  } else {
    body = (
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <QuizInput
            content={content}
            onContentChange={setContent}
            topic={topic}
            onTopicChange={setTopic}
            difficulty={difficulty}
            onDifficultyChange={setDifficulty}
            count={count}
            onCountChange={setCount}
            library={library}
            selectedIds={selectedFiles.map((f) => f.id)}
            onToggleFile={handleToggleFile}
            loading={false}
            onGenerate={handleGenerate}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <Screen edges={['top']}>
      {topBar}
      {body}
      <ConfirmDialog
        visible={leaveVisible}
        icon="exit-outline"
        tone="danger"
        title="Leave this quiz?"
        message="Your progress on this quiz will be lost."
        confirmLabel="Leave"
        cancelLabel="Keep going"
        onConfirm={() => {
          setLeaveVisible(false);
          reset();
        }}
        onCancel={() => setLeaveVisible(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  content: { paddingHorizontal: 16, paddingBottom: 24 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 },
  centerText: { textAlign: 'center', maxWidth: 300 },
  row: { flexDirection: 'row', gap: 12, marginTop: 4 },
});
