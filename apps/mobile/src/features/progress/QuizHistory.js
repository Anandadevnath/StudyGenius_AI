import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Badge } from '../../components/Badge';
import { Card } from '../../components/Card';
import { Text } from '../../components/Text';
import { useTheme } from '../../theme/ThemeProvider';

const COLLAPSED_COUNT = 5;

function dateLabel(attempt) {
  const value = attempt.completedAt ?? attempt.createdAt;
  if (!value) return '';
  const date = value?.toDate?.() ?? new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/** Saved quiz results. Tapping a row starts a new quiz on the same topic. */
export function QuizHistory({ attempts, loading = false, onOpenAttempt }) {
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? attempts : attempts.slice(0, COLLAPSED_COUNT);
  const hidden = attempts.length - shown.length;
  // Last 10 scores, oldest first, so the bars read left (older) to right (newer).
  const trend = attempts
    .slice(0, 10)
    .map((attempt) => {
      const total = Number(attempt.total) || 0;
      return total > 0 ? Math.round(((Number(attempt.score) || 0) / total) * 100) : null;
    })
    .filter((point) => point !== null)
    .reverse();

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <View style={[styles.icon, { backgroundColor: colors.aiAccentSoft }]}>
          <Ionicons name="school-outline" size={18} color={colors.aiAccent} />
        </View>
        <View style={styles.flex}>
          <Text variant="headlineSm" color={colors.textHeading}>
            Quiz history
          </Text>
          <Text variant="labelSm" color={colors.textMuted}>
            Tap a result to practice that topic again
          </Text>
        </View>
      </View>

      {trend.length >= 2 ? (
        <View style={styles.trend} accessibilityLabel="Score trend, oldest to newest">
          {trend.map((point, index) => (
            <View key={index} style={styles.trendCol}>
              <View
                style={[
                  styles.trendBar,
                  {
                    height: Math.max(4, (point / 100) * 36),
                    backgroundColor:
                      point >= 80 ? colors.success : point >= 50 ? colors.warning : colors.danger,
                  },
                ]}
              />
            </View>
          ))}
        </View>
      ) : null}

      {loading && attempts.length === 0 ? (
        <View style={styles.empty}>
          <ActivityIndicator color={colors.primary} />
          <Text variant="labelSm" color={colors.textMuted}>
            Loading quiz results…
          </Text>
        </View>
      ) : shown.length ? (
        <>
          {shown.map((attempt) => {
            const total = Math.max(0, Number(attempt.total) || 0);
            const score = Math.max(0, Number(attempt.score) || 0);
            const percent = total > 0 ? Math.round((score / total) * 100) : 0;
            const date = dateLabel(attempt);
            return (
              <Pressable
                key={attempt.attemptId ?? attempt.id}
                onPress={() => onOpenAttempt?.(attempt)}
                accessibilityRole="button"
                accessibilityLabel={`${attempt.title || attempt.topic || 'AI Quiz'}, ${score} of ${total}. Practice again`}
                style={({ pressed }) => [
                  styles.row,
                  { borderTopColor: colors.border, opacity: pressed ? 0.7 : 1 },
                ]}
              >
                <View style={styles.flex}>
                  <Text variant="title" color={colors.textHeading} numberOfLines={1}>
                    {attempt.title || attempt.topic || 'AI Quiz'}
                  </Text>
                  <Text variant="labelSm" color={colors.textMuted} numberOfLines={1}>
                    {[
                      `${score}/${total} correct`,
                      date,
                      attempt.pendingSync ? 'Waiting to sync' : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </View>
                <Badge
                  label={`${percent}%`}
                  tone={percent >= 80 ? 'success' : percent >= 50 ? 'warning' : 'danger'}
                />
                <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
              </Pressable>
            );
          })}
          {attempts.length > COLLAPSED_COUNT ? (
            <Pressable
              onPress={() => setExpanded((value) => !value)}
              accessibilityRole="button"
              style={styles.toggle}
            >
              <Text variant="label" color={colors.primary}>
                {expanded ? 'Show less' : `Show ${hidden} more`}
              </Text>
            </Pressable>
          ) : null}
        </>
      ) : (
        <View style={styles.empty}>
          <Ionicons name="bar-chart-outline" size={24} color={colors.textMuted} />
          <Text variant="bodySm" color={colors.textMuted} style={styles.emptyText}>
            Finish a practice quiz to see your score history here.
          </Text>
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: 2 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 11,
  },
  trend: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 36 },
  trendCol: { flex: 1, justifyContent: 'flex-end' },
  trendBar: { borderRadius: 3 },
  toggle: { alignItems: 'center', paddingVertical: 4 },
  empty: { alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12 },
  emptyText: { textAlign: 'center' },
});

export default QuizHistory;
