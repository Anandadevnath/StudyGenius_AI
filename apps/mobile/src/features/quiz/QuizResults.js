import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, Share, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../components/Text';
import { Card } from '../../components/Card';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { FadeInView } from '../../components/FadeInView';
import { useTheme } from '../../theme/ThemeProvider';

const SAVE_TEXT = {
  saving: 'Saving your result…',
  pending: 'Saved on this device; waiting to sync',
  saved: 'Result saved to Progress',
  error: 'Could not save your result',
};

/** Score, answer review and the next-step buttons. */
export function QuizResults({ quiz, title, answers, score, saveState, onRetrySave, onRetake, onRetryMissed, onNew }) {
  const { colors } = useTheme();
  const total = quiz.questions.length;
  const percent = Math.round((score / total) * 100);
  const missed = answers.filter((a) => !a.isCorrect).length;
  const [shown, setShown] = useState(0);
  const [reviewing, setReviewing] = useState(false);
  const counter = useRef(new Animated.Value(0)).current;

  // Count the score up from 0.
  useEffect(() => {
    const id = counter.addListener(({ value }) => setShown(Math.round(value)));
    Animated.timing(counter, {
      toValue: percent,
      duration: 900,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
    return () => counter.removeListener(id);
  }, [counter, percent]);

  const great = percent >= 80;
  const label = great ? 'Excellent' : percent >= 50 ? 'Good effort' : 'Keep practicing';
  const share = () =>
    Share.share({ message: `I scored ${score}/${total} (${percent}%) on "${title}" with StudyGenius AI!` }).catch(() => {});

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <FadeInView style={styles.hero}>
        <View style={[styles.ring, { backgroundColor: great ? colors.successSoft : colors.primarySoft }]}>
          <Ionicons
            name={great ? 'trophy' : percent >= 50 ? 'ribbon-outline' : 'book-outline'}
            size={22}
            color={great ? colors.success : colors.primary}
          />
          <Text variant="display" color={great ? colors.success : colors.primary}>
            {shown}%
          </Text>
        </View>
        <Text variant="headlineMd" color={colors.textHeading}>
          {score} of {total} correct
        </Text>
        <Badge label={label} tone={percent >= 50 ? 'success' : 'warning'} />
        <View style={styles.saveRow}>
          <Text variant="labelSm" color={saveState === 'error' ? colors.danger : colors.textMuted}>
            {SAVE_TEXT[saveState] ?? 'Your result will be saved automatically'}
          </Text>
          {saveState === 'error' ? (
            <Text variant="labelSm" color={colors.primary} onPress={onRetrySave} accessibilityRole="button">
              Retry
            </Text>
          ) : null}
        </View>
      </FadeInView>

      <FadeInView delay={120} style={styles.actions}>
        {missed > 0 ? (
          <Button
            label={`Practice ${missed} missed ${missed === 1 ? 'question' : 'questions'}`}
            icon="refresh-circle-outline"
            onPress={onRetryMissed}
          />
        ) : null}
        <View style={styles.row}>
          <Button label="Retake" variant="secondary" icon="refresh" fullWidth={false} style={styles.flex} onPress={onRetake} />
          <Button label="New quiz" variant="secondary" icon="add" fullWidth={false} style={styles.flex} onPress={onNew} />
        </View>
        <View style={styles.row}>
          <Button
            label={reviewing ? 'Hide answers' : 'Review answers'}
            variant="outline"
            icon={reviewing ? 'chevron-up' : 'list-outline'}
            fullWidth={false}
            style={styles.flex}
            onPress={() => setReviewing((v) => !v)}
          />
          <Button label="Share" variant="outline" icon="share-outline" fullWidth={false} style={styles.flex} onPress={share} />
        </View>
      </FadeInView>

      {reviewing
        ? answers.map((answer, i) => (
            <FadeInView key={answer.questionIndex} delay={i * 50}>
              <Card style={styles.review}>
                <View style={styles.reviewHead}>
                  <Ionicons
                    name={answer.isCorrect ? 'checkmark-circle' : 'close-circle'}
                    size={20}
                    color={answer.isCorrect ? colors.success : colors.danger}
                  />
                  <Text variant="label" color={colors.textHeading} style={styles.flex}>
                    {i + 1}. {answer.question}
                  </Text>
                </View>
                {!answer.isCorrect ? (
                  <Text variant="bodySm" color={colors.danger}>
                    Your answer: {answer.selectedAnswer}
                  </Text>
                ) : null}
                <Text variant="bodySm" color={colors.success}>
                  Correct answer: {answer.correctAnswer}
                </Text>
                {quiz.questions[answer.questionIndex]?.explanation ? (
                  <Text variant="bodySm" color={colors.textMuted}>
                    {quiz.questions[answer.questionIndex].explanation}
                  </Text>
                ) : null}
              </Card>
            </FadeInView>
          ))
        : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 24, gap: 16 },
  flex: { flex: 1 },
  hero: { alignItems: 'center', gap: 12, paddingTop: 12 },
  ring: { width: 150, height: 150, borderRadius: 75, alignItems: 'center', justifyContent: 'center', gap: 2 },
  saveRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  actions: { gap: 12 },
  row: { flexDirection: 'row', gap: 12 },
  review: { gap: 6 },
  reviewHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
});

export default QuizResults;
