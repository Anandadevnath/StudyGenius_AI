import { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../components/Text';
import { Card } from '../../components/Card';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { ProgressBar } from '../../components/ProgressBar';
import { FadeInView } from '../../components/FadeInView';
import { OptionRow } from './OptionRow';
import { useTheme } from '../../theme/ThemeProvider';

/** One question with its options, explanation and Next button. */
export function QuizQuestion({ quiz, title, index, selectedIndex, answered, score, onSelect, onNext }) {
  const { colors } = useTheme();
  const scrollRef = useRef(null);
  const total = quiz.questions.length;
  const current = quiz.questions[index];
  const isLast = index === total - 1;
  const correct = selectedIndex === current.correctIndex;

  // Bring the explanation into view once an answer is chosen.
  useEffect(() => {
    if (answered) setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 250);
  }, [answered]);

  return (
    <>
      <ScrollView ref={scrollRef} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.progressRow}>
          <Badge label={`${index + 1} / ${total}`} tone="primary" />
          <Text variant="labelSm" color={colors.textMuted} style={styles.flex} numberOfLines={1}>
            {title}
          </Text>
          <Ionicons name="trophy-outline" size={15} color={colors.textMuted} />
          <Text variant="labelSm" color={colors.textMuted}>
            {score}
          </Text>
        </View>
        <ProgressBar progress={(index + (answered ? 1 : 0)) / total} />

        <FadeInView key={`q-${index}`} style={styles.block}>
          <Card>
            <Text variant="headlineSm" color={colors.textHeading}>
              {current.question}
            </Text>
          </Card>

          {current.options.map((option, optionIndex) => {
            const selected = selectedIndex === optionIndex;
            let tone = null;
            if (answered) {
              tone = optionIndex === current.correctIndex ? 'correct' : selected ? 'incorrect' : 'dim';
            }
            return (
              <OptionRow
                key={`${index}-${optionIndex}`}
                option={{ letter: String.fromCharCode(65 + optionIndex), text: option }}
                selected={selected}
                onPress={() => onSelect(optionIndex)}
                disabled={answered}
                tone={tone}
              />
            );
          })}
        </FadeInView>

        {answered ? (
          <FadeInView>
            <Card style={[styles.explanation, { backgroundColor: correct ? colors.successSoft : colors.dangerSoft }]}>
              <View style={styles.explanationHead}>
                <Ionicons
                  name={correct ? 'checkmark-circle' : 'close-circle'}
                  size={20}
                  color={correct ? colors.success : colors.danger}
                />
                <Text variant="label" color={correct ? colors.success : colors.danger}>
                  {correct ? 'Correct!' : 'Not quite'}
                </Text>
              </View>
              <Text variant="bodySm" color={colors.textBody}>
                {current.explanation}
              </Text>
            </Card>
          </FadeInView>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { backgroundColor: colors.background, borderTopColor: colors.border }]}>
        <Button
          label={isLast ? 'Finish quiz' : 'Next question'}
          iconRight={isLast ? 'flag' : 'arrow-forward'}
          disabled={!answered}
          onPress={onNext}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 16, paddingBottom: 16, gap: 12 },
  block: { gap: 12 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  explanation: { gap: 8 },
  explanationHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  footer: { padding: 16, borderTopWidth: StyleSheet.hairlineWidth },
});

export default QuizQuestion;
