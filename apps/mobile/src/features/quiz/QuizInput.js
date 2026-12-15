import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../components/Text';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Chip } from '../../components/Chip';
import { SegmentedControl } from '../../components/SegmentedControl';
import { FadeInView } from '../../components/FadeInView';
import { useTheme } from '../../theme/ThemeProvider';
import { QUIZ_CONTENT_MAX, QUIZ_TOPIC_MAX, QUIZ_MAX_FILES } from '../../services/api/quiz';

const PLACEHOLDER =
  'Paste your study notes or any text you want quizzed on here...\n\n' +
  'Example: "Raft is a consensus algorithm that ensures consistency across distributed nodes."';

const DIFFICULTIES = [
  { value: 'easy', label: 'Easy', icon: 'leaf-outline' },
  { value: 'medium', label: 'Medium', icon: 'flash-outline' },
  { value: 'hard', label: 'Hard', icon: 'flame-outline' },
];
const COUNTS = [3, 5, 10].map((n) => ({ value: n, label: String(n) }));

function FieldLabel({ icon, children }) {
  const { colors } = useTheme();
  return (
    <View style={styles.label}>
      <Ionicons name={icon} size={15} color={colors.textMuted} />
      <Text variant="labelSm" color={colors.textBody}>
        {children}
      </Text>
    </View>
  );
}

/** The "Build a quiz" form. State lives in the screen so it survives a failed run. */
export function QuizInput({
  content,
  onContentChange,
  topic,
  onTopicChange,
  difficulty,
  onDifficultyChange,
  count,
  onCountChange,
  library,
  selectedIds,
  onToggleFile,
  loading,
  onGenerate,
}) {
  const { colors } = useTheme();
  const inputStyle = { backgroundColor: colors.surface, borderColor: colors.border, color: colors.textHeading };

  return (
    <View style={styles.wrap}>
      <FadeInView>
        <Card style={styles.card}>
          <Text variant="title" color={colors.textHeading}>
            Build a quiz
          </Text>
          <Text variant="bodySm" color={colors.textMuted}>
            Paste notes or pick files from your library. AI writes multiple-choice questions.
          </Text>

          <View style={styles.field}>
            <FieldLabel icon="create-outline">Study notes</FieldLabel>
            <TextInput
              style={[styles.textArea, inputStyle]}
              value={content}
              onChangeText={onContentChange}
              placeholder={PLACEHOLDER}
              placeholderTextColor={colors.textMuted}
              multiline
              maxLength={QUIZ_CONTENT_MAX}
              autoCapitalize="sentences"
              accessibilityLabel="Study material for quiz"
            />
            <Text variant="labelSm" color={colors.textMuted} style={styles.count}>
              {content.trim().length.toLocaleString()} / {QUIZ_CONTENT_MAX.toLocaleString()}
            </Text>
          </View>

          {library.length > 0 ? (
            <View style={styles.field}>
              <FieldLabel icon="folder-open-outline">
                Or use library files ({selectedIds.length}/{QUIZ_MAX_FILES})
              </FieldLabel>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chips}
                keyboardShouldPersistTaps="handled"
              >
                {library.map((note) => {
                  const id = note.noteId ?? note.id;
                  const active = selectedIds.includes(id);
                  return (
                    <Chip
                      key={id}
                      label={note.title || 'Untitled'}
                      active={active}
                      onPress={() => onToggleFile(note)}
                    />
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          <View style={styles.field}>
            <FieldLabel icon="pricetag-outline">Topic (optional)</FieldLabel>
            <TextInput
              style={[styles.input, inputStyle]}
              value={topic}
              onChangeText={onTopicChange}
              placeholder="e.g., Raft Consensus"
              placeholderTextColor={colors.textMuted}
              maxLength={QUIZ_TOPIC_MAX}
              autoCapitalize="words"
              accessibilityLabel="Quiz topic"
            />
          </View>

          <View style={styles.field}>
            <FieldLabel icon="speedometer-outline">Difficulty</FieldLabel>
            <SegmentedControl value={difficulty} onChange={onDifficultyChange} options={DIFFICULTIES} />
          </View>

          <View style={styles.field}>
            <FieldLabel icon="list-outline">Number of questions</FieldLabel>
            <SegmentedControl value={count} onChange={onCountChange} options={COUNTS} />
          </View>

          <Button label="Generate quiz" icon="sparkles" loading={loading} onPress={onGenerate} />
        </Card>
      </FadeInView>

      <FadeInView delay={90}>
        <Card style={styles.note}>
          <Ionicons name="information-circle-outline" size={18} color={colors.aiAccent} />
          <Text variant="bodySm" color={colors.textBody} style={styles.noteText}>
            AI-generated questions can contain mistakes. Check them against your original notes.
          </Text>
        </Card>
      </FadeInView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  card: { gap: 16 },
  field: { gap: 8 },
  label: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  textArea: {
    minHeight: 160,
    maxHeight: 300,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    fontSize: 15,
    lineHeight: 22,
    textAlignVertical: 'top',
  },
  count: { textAlign: 'right' },
  input: { height: 48, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1, fontSize: 15 },
  chips: { gap: 8, paddingRight: 8 },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  noteText: { flex: 1 },
});

export default QuizInput;
