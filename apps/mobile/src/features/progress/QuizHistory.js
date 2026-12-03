import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Text } from '../../components/Text';
import { useTheme } from '../../theme/ThemeProvider';

function dateLabel(value) {
  const date = value?.toDate?.() ?? new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function QuizHistory({ attempts, loading = false, onRetry }) {
  const { colors } = useTheme();
  const recent = attempts.slice(0, 5);

  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <View style={styles.header}>
        <View style={[styles.icon, { backgroundColor: colors.aiAccentSoft }]}>
          <Ionicons name="school-outline" size={18} color={colors.aiAccent} />
        </View>
        <View style={styles.flex}>
          <Text variant="headlineSm" color={colors.textHeading}>Quiz history</Text>
          <Text variant="labelSm" color={colors.textMuted}>Recent saved results</Text>
        </View>
      </View>

      {loading && recent.length === 0 ? (
        <View style={styles.empty}>
          <ActivityIndicator color={colors.primary} />
          <Text variant="labelSm" color={colors.textMuted}>Loading quiz results…</Text>
        </View>
      ) : recent.length ? (
        recent.map((attempt) => {
          const total = Math.max(0, Number(attempt.total) || 0);
          const score = Math.max(0, Number(attempt.score) || 0);
          const percent = total > 0 ? Math.round((score / total) * 100) : 0;
          return (
            <View key={attempt.attemptId ?? attempt.id} style={[styles.row, { borderTopColor: colors.border }]}>
              <View style={styles.flex}>
                <Text variant="title" color={colors.textHeading} numberOfLines={1}>
                  {attempt.title || attempt.topic || 'AI Quiz'}
                </Text>
                <Text variant="labelSm" color={colors.textMuted} numberOfLines={1}>
                  {attempt.topic || 'General study'} · {dateLabel(attempt.completedAt)}
                  {attempt.pendingSync ? ' · Waiting to sync' : ''}
                </Text>
              </View>
              <Text variant="label" color={colors.textBody}>{score}/{total}</Text>
              <Badge label={`${percent}%`} tone={percent >= 80 ? 'success' : percent >= 50 ? 'warning' : 'danger'} />
            </View>
          );
        })
      ) : (
        <View style={styles.empty}>
          <Ionicons name="bar-chart-outline" size={24} color={colors.textMuted} />
          <Text variant="bodySm" color={colors.textMuted} style={styles.emptyText}>
            Finish a practice quiz to see your score history here.
          </Text>
          {onRetry ? <Button label="Refresh" variant="ghost" size="sm" fullWidth={false} onPress={onRetry} /> : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, padding: 16, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 9, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 11 },
  empty: { alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12 },
  emptyText: { textAlign: 'center' },
});

export default QuizHistory;
