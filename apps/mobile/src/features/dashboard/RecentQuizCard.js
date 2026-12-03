import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Card } from '../../components/Card';
import { Text } from '../../components/Text';
import { useTheme } from '../../theme/ThemeProvider';

export function RecentQuizCard({ attempt, onPress }) {
  const { colors } = useTheme();
  const total = Math.max(0, Number(attempt?.total) || 0);
  const score = Math.max(0, Number(attempt?.score) || 0);
  const percent = total > 0 ? Math.round((score / total) * 100) : 0;

  return (
    <Card padded={false}>
      <Pressable onPress={onPress} style={styles.row} accessibilityRole="button" accessibilityLabel="Open quiz history in Progress">
        <View style={[styles.icon, { backgroundColor: colors.aiHighlightSoft }]}>
          <Ionicons name="school-outline" size={20} color={colors.aiHighlight} />
        </View>
        <View style={styles.content}>
          <Text variant="labelSm" color={colors.textMuted}>{attempt ? 'LATEST QUIZ' : 'QUIZ PRACTICE'}</Text>
          <Text variant="title" color={colors.textHeading} numberOfLines={1}>
            {attempt ? attempt.title || attempt.topic || 'AI Quiz' : 'Your results appear here'}
          </Text>
          <Text variant="labelSm" color={colors.textMuted} numberOfLines={1}>
            {attempt
              ? `${attempt.topic || 'General study'}${attempt.pendingSync ? ' · Waiting to sync' : ''}`
              : 'Take a quiz to track your revision progress.'}
          </Text>
        </View>
        {attempt ? (
          <View style={[styles.score, { backgroundColor: percent >= 80 ? colors.successSoft : colors.warningSoft }]}>
            <Text variant="title" color={percent >= 80 ? colors.success : colors.warning}>{percent}%</Text>
            <Text variant="labelXs" color={colors.textMuted}>{score}/{total}</Text>
          </View>
        ) : <Ionicons name="arrow-forward" size={18} color={colors.textMuted} />}
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  icon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  content: { flex: 1, gap: 2 },
  score: { minWidth: 55, borderRadius: 12, alignItems: 'center', paddingHorizontal: 8, paddingVertical: 5 },
});

export default RecentQuizCard;
