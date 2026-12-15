import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  TextInput,
  Keyboard,
  ActivityIndicator,
  Pressable,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../src/components/Text';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { Badge } from '../../src/components/Badge';
import { Chip } from '../../src/components/Chip';
import { Screen } from '../../src/components/Screen';
import { IconButton } from '../../src/components/IconButton';
import { OptionRow } from '../../src/features/quiz/OptionRow';
import { useTheme } from '../../src/theme/ThemeProvider';
import { useQuizStore } from '../../src/stores/quizStore';
import { useNotesStore } from '../../src/stores/notesStore';
import { useAuthStore } from '../../src/stores/authStore';
import { useToast } from '../../src/components/Toast';
import { QUIZ_CONTENT_MAX, QUIZ_TOPIC_MAX, validateQuizInput } from '../../src/services/api/quiz';

const PLACEHOLDER_CONTENT =
  'Paste your study notes or any text you want quizzed on here...\n\n' +
  'Example: "Raft is a consensus algorithm that ensures consistency across distributed nodes. ' +
  'It uses leader election with randomized timeouts to prevent split votes."';

const QUIZ_SUPPORTED_TYPES = new Set([
  'application/pdf',
  'text/plain',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

function noteToQuizFile(note) {
  const id = note.noteId ?? note.id;
  return {
    id,
    url: note.downloadUrl,
    fileType: note.fileType,
    name: note.title || 'Study file',
  };
}

export default function QuizScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { colors } = theme;
  const { showToast } = useToast();
  const { user } = useAuthStore();
  const { notes, load: loadNotes } = useNotesStore();

  // Load notes on mount if user is signed in.
  useEffect(() => {
    if (user?.uid) {
      loadNotes(user.uid);
    }
  }, [user?.uid, loadNotes]);

  const {
    quiz,
    title,
    status,
    error,
    currentIndex,
    selectedIndex,
    answered,
    score,
    quizRunId,
    attemptSaveState,
    generateQuiz,
    selectOption,
    nextQuestion,
    saveCompletedAttempt,
    reset,
  } = useQuizStore();

  const [inputContent, setInputContent] = useState('');
  const { topic: topicParam, noteId: noteIdParam } = useLocalSearchParams();
  const [inputTopic, setInputTopic] = useState(typeof topicParam === 'string' ? topicParam : '');
  const [difficulty, setDifficulty] = useState('medium');
  const [count, setCount] = useState(5);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const preselectedRef = useRef(false);
  const savedAttemptForRunRef = useRef(null);
  const quizIsFinished = Boolean(quiz && answered && currentIndex === quiz.questions.length - 1);

  useEffect(() => {
    if (!quizIsFinished || !user?.uid || !quizRunId || savedAttemptForRunRef.current === quizRunId) return;
    savedAttemptForRunRef.current = quizRunId;
    saveCompletedAttempt(user.uid).then((attempt) => {
      showToast(attempt?.pendingSync
        ? { tone: 'info', title: 'Result saved on this device', message: 'It will sync to your account when the connection returns.' }
        : { tone: 'success', title: 'Quiz result saved', message: 'Your score is now included in Progress.' });
    }).catch((error) => {
      savedAttemptForRunRef.current = null;
      showToast({ tone: 'error', title: 'Result not saved', message: error?.message || 'Try again from your results.' });
    });
  }, [quizIsFinished, user?.uid, quizRunId, saveCompletedAttempt, showToast]);

  const handleGenerate = useCallback(async () => {
    Keyboard.dismiss();
    const hasContent = inputContent.trim().length > 0;
    const hasFiles = selectedFiles.length > 0;
    if (!hasContent && !hasFiles) {
      showToast({
        tone: 'error',
        title: 'Check your input',
        message: 'Add study material or select a file.',
      });
      return;
    }
    // Validate only if we have content (files have their own validation)
    if (hasContent) {
      const check = validateQuizInput({
        content: inputContent,
        topic: inputTopic,
        difficulty,
        count,
      });
      if (!check.valid) {
        showToast({ tone: 'error', title: 'Check your input', message: check.error });
        return;
      }
    }
    try {
      await generateQuiz({
        content: hasContent ? inputContent.trim() : undefined,
        files: selectedFiles,
        topic: inputTopic.trim() || undefined,
        difficulty,
        count,
      });
      showToast({
        tone: 'success',
        title: 'Quiz ready',
        message: 'Your AI quiz has been generated.',
      });
    } catch (_e) {
      // Error state is rendered on screen.
    }
  }, [inputContent, inputTopic, difficulty, count, selectedFiles, generateQuiz, showToast]);

  // Opened from Home/Library with a note: start with that note selected.
  useEffect(() => {
    if (preselectedRef.current || typeof noteIdParam !== 'string') return;
    const note = notes.find((n) => (n.noteId ?? n.id) === noteIdParam);
    if (!note) return;
    preselectedRef.current = true;
    if (note.downloadUrl && QUIZ_SUPPORTED_TYPES.has(note.fileType)) {
      setSelectedFiles([noteToQuizFile(note)]);
    }
  }, [noteIdParam, notes]);

  const handleSelectOption = useCallback(
    (index) => {
      selectOption(index);
    },
    [selectOption],
  );

  const handleNext = useCallback(() => {
    nextQuestion();
  }, [nextQuestion]);

  const handleRestart = useCallback(() => {
    reset();
    setInputContent('');
    setInputTopic('');
    setDifficulty('medium');
    setCount(5);
    setSelectedFiles([]);
  }, [reset]);

  const handleToggleFile = useCallback((note) => {
    const id = note.noteId ?? note.id;
    setSelectedFiles((prev) => {
      const exists = prev.find((f) => f.id === id);
      if (exists) {
        return prev.filter((f) => f.id !== id);
      }
      return [...prev, noteToQuizFile(note)];
    });
  }, []);

  const renderTopBar = () => (
    <View style={styles.topBar}>
      <IconButton name="arrow-back" onPress={() => router.back()} label="Go back" />
      <Text variant="headlineSm" color={colors.textHeading} style={styles.flex}>
        AI Quiz
      </Text>
      <IconButton
        name="person"
        variant="primary"
        label="Profile"
        onPress={() => router.push('/(tabs)/profile')}
      />
    </View>
  );

  // Input state: nothing generated yet.
  if (status === 'idle' && !quiz) {
    return (
      <Screen edges={['top']}>
        {renderTopBar()}
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Card style={styles.inputCard}>
            <Text variant="title" color={colors.textHeading} style={styles.inputTitle}>
              Build a Quiz
            </Text>
            <Text variant="bodySm" color={colors.textMuted} style={styles.inputHint}>
              Paste notes or lecture text and StudyGenius AI will generate multiple-choice
              questions.
            </Text>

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
              accessibilityLabel="Study material for quiz"
            />
            <Text variant="labelSm" color={colors.textMuted} style={styles.charCount}>
              {inputContent.trim().length.toLocaleString()} / {QUIZ_CONTENT_MAX.toLocaleString()}{' '}
              characters
            </Text>

            <View style={styles.fieldRow}>
              <View style={styles.fieldLabel}>
                <Text variant="labelSm" color={colors.textBody}>
                  Topic (optional)
                </Text>
              </View>
              <TextInput
                style={[
                  styles.titleInput,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    color: colors.textHeading,
                  },
                ]}
                value={inputTopic}
                onChangeText={setInputTopic}
                placeholder="e.g., Raft Consensus"
                placeholderTextColor={colors.textMuted}
                maxLength={QUIZ_TOPIC_MAX}
                autoCapitalize="words"
                accessibilityLabel="Quiz topic"
              />
            </View>

            <View style={styles.optionRow}>
              <Text variant="labelSm" color={colors.textBody}>
                Difficulty
              </Text>
              <View style={styles.segmented}>
                {['easy', 'medium', 'hard'].map((level) => (
                  <Pressable
                    key={level}
                    accessibilityRole="button"
                    accessibilityLabel={`${level} difficulty`}
                    accessibilityState={{ selected: difficulty === level }}
                    style={[
                      styles.segButton,
                      {
                        backgroundColor: difficulty === level ? colors.primary : colors.surfaceAlt,
                        borderRadius: theme.radii.pill,
                      },
                    ]}
                    onPress={() => setDifficulty(level)}
                  >
                    <Text
                      variant="labelSm"
                      color={difficulty === level ? '#fff' : colors.textHeading}
                    >
                      {level.charAt(0).toUpperCase() + level.slice(1)}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={styles.optionRow}>
              <Text variant="labelSm" color={colors.textBody}>
                Questions
              </Text>
              <View style={styles.segmented}>
                {[3, 5, 10].map((n) => (
                  <Pressable
                    key={n}
                    accessibilityRole="button"
                    accessibilityLabel={`${n} questions`}
                    accessibilityState={{ selected: count === n }}
                    style={[
                      styles.segButton,
                      {
                        backgroundColor: count === n ? colors.primary : colors.surfaceAlt,
                        borderRadius: theme.radii.pill,
                      },
                    ]}
                    onPress={() => setCount(n)}
                  >
                    <Text variant="labelSm" color={count === n ? '#fff' : colors.textHeading}>
                      {n}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {notes && notes.length > 0 ? (
              <View style={styles.librarySection}>
                <Text variant="labelSm" color={colors.textMuted} style={styles.libraryTitle}>
                  Or select from Library
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.libraryChips}
                >
                  {notes
                    .filter((n) => n.downloadUrl && QUIZ_SUPPORTED_TYPES.has(n.fileType))
                    .slice(0, 12)
                    .map((note) => {
                      const id = note.noteId ?? note.id;
                      const isSelected = selectedFiles.some((f) => f.id === id);
                      return (
                        <Chip
                          key={id}
                          label={note.title || 'Untitled'}
                          active={isSelected}
                          onPress={() => handleToggleFile(note)}
                          accessibilityLabel={
                            isSelected ? `Remove ${note.title}` : `Add ${note.title}`
                          }
                        />
                      );
                    })}
                </ScrollView>
                {selectedFiles.length > 0 && (
                  <Text variant="labelSm" color={colors.aiAccent} style={styles.selectedCount}>
                    {selectedFiles.length} file{selectedFiles.length > 1 ? 's' : ''} selected
                  </Text>
                )}
              </View>
            ) : null}

            <Button
              label="Generate Quiz"
              icon="sparkles"
              loading={status === 'loading'}
              onPress={handleGenerate}
            />
          </Card>

          <Card style={styles.noteCard}>
            <Text variant="labelSm" color={colors.aiAccent} style={styles.aiNoteLabel}>
              AI-generated content
            </Text>
            <Text variant="bodySm" color={colors.textBody}>
              Questions are generated from the text you provide and may contain inaccuracies —
              always verify against your original study material.
            </Text>
          </Card>
        </ScrollView>
      </Screen>
    );
  }

  // Loading state.
  if (status === 'loading') {
    return (
      <Screen edges={['top']}>
        {renderTopBar()}
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text variant="body" color={colors.textMuted}>
            Generating your quiz...
          </Text>
        </View>
      </Screen>
    );
  }

  // Error state.
  if (status === 'error') {
    return (
      <Screen edges={['top']}>
        {renderTopBar()}
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={48} color={colors.danger} />
          <Text variant="title" color={colors.danger}>
            Couldn&apos;t generate quiz
          </Text>
          <Text variant="body" color={colors.textBody} style={styles.errorText}>
            {error}
          </Text>
          <View style={styles.errorActions}>
            <Button variant="secondary" label="Edit Content" fullWidth={false} onPress={reset} />
            <Button label="Try Again" icon="refresh" fullWidth={false} onPress={handleGenerate} />
          </View>
        </View>
      </Screen>
    );
  }

  // Results state: all questions answered.
  const total = quiz.questions.length;
  const isLast = currentIndex === total - 1;
  const isFinished = answered && isLast;

  if (isFinished) {
    const percent = Math.round((score / total) * 100);
    return (
      <Screen edges={['top']}>
        {renderTopBar()}
        <View style={styles.center}>
          <View style={[styles.scoreRing, { backgroundColor: colors.primarySoft }]}>
            <Text variant="display" color={colors.primary}>
              {percent}%
            </Text>
          </View>
          <Text variant="headlineMd" color={colors.textHeading}>
            {score} of {total} correct
          </Text>
          <Badge
            label={percent >= 80 ? 'Excellent' : percent >= 50 ? 'Good effort' : 'Keep practicing'}
            tone={percent >= 80 ? 'success' : 'warning'}
          />
          <Text variant="labelSm" color={colors.textMuted}>
            {attemptSaveState === 'saving'
              ? 'Saving your result…'
              : attemptSaveState === 'pending'
                ? 'Saved on this device; waiting to sync'
                : attemptSaveState === 'saved'
                  ? 'Result saved to Progress'
                  : 'Your quiz result will be saved automatically'}
          </Text>
          <View style={styles.errorActions}>
            <Button
              variant="secondary"
              label="Try Again"
              icon="refresh"
              fullWidth={false}
              onPress={handleRestart}
            />
            <Button label="New Quiz" icon="add-outline" fullWidth={false} onPress={handleRestart} />
          </View>
        </View>
      </Screen>
    );
  }

  // Quiz state: show current question.
  const current = quiz.questions[currentIndex];

  return (
    <Screen edges={['top']}>
      {renderTopBar()}

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.progressRow}>
          <Badge label={`${currentIndex + 1} / ${total}`} tone="primary" />
          <Text variant="labelSm" color={colors.textMuted} style={styles.flex} numberOfLines={1}>
            {title}
          </Text>
          <Text variant="labelSm" color={colors.textMuted}>
            Score: {score}
          </Text>
        </View>

        <Card style={styles.question}>
          <Text variant="headlineSm" color={colors.textHeading}>
            {current.question}
          </Text>
        </Card>

        {current.options.map((option, index) => {
          const selected = selectedIndex === index;
          const isCorrectOption = index === current.correctIndex;
          let tone = null;
          if (answered) {
            tone = isCorrectOption ? 'correct' : selected ? 'incorrect' : 'dim';
          }
          return (
            <OptionRow
              key={`${currentIndex}-${index}`}
              option={{ letter: String.fromCharCode(65 + index), text: option }}
              selected={selected}
              onPress={() => handleSelectOption(index)}
              disabled={answered}
              tone={tone}
            />
          );
        })}

        {answered ? (
          <Card style={[styles.explanation, { backgroundColor: colors.successSoft }]}>
            <View style={styles.explanationHead}>
              <Ionicons
                name={selectedIndex === current.correctIndex ? 'checkmark-circle' : 'close-circle'}
                size={20}
                color={selectedIndex === current.correctIndex ? colors.success : colors.danger}
              />
              <Text
                variant="label"
                color={selectedIndex === current.correctIndex ? colors.success : colors.danger}
              >
                {selectedIndex === current.correctIndex ? 'Correct!' : 'Not quite'}
              </Text>
            </View>
            <Text variant="bodySm" color={colors.textBody}>
              {current.explanation}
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
          label={isLast ? 'Finish Quiz' : 'Next Question'}
          iconRight="arrow-forward"
          style={styles.flex}
          disabled={!answered}
          onPress={handleNext}
        />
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
  content: { paddingHorizontal: 16, paddingBottom: 16, gap: 12 },
  inputCard: { gap: 12 },
  inputTitle: { marginBottom: 2 },
  inputHint: { marginBottom: 4 },
  textArea: {
    minHeight: 180,
    maxHeight: 320,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    fontSize: 15,
    lineHeight: 22,
    textAlignVertical: 'top',
  },
  charCount: { textAlign: 'right' },
  fieldRow: { gap: 8, marginTop: 4 },
  fieldLabel: { marginBottom: 2 },
  titleInput: {
    height: 48,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    fontSize: 15,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  segmented: { flexDirection: 'row', gap: 8 },
  segButton: {
    minHeight: 44,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  noteCard: { gap: 6 },
  aiNoteLabel: { fontWeight: '600' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  errorText: { textAlign: 'center', maxWidth: 300 },
  errorActions: { flexDirection: 'row', gap: 12, marginTop: 8 },
  librarySection: { gap: 10, marginTop: 4 },
  libraryTitle: { fontWeight: '600' },
  libraryChips: { gap: 8, paddingRight: 8 },
  selectedCount: { fontWeight: '600' },
  scoreRing: {
    width: 140,
    height: 140,
    borderRadius: 70,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  question: { gap: 10 },
  explanation: { gap: 8 },
  explanationHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderTopWidth: 1,
  },
});
