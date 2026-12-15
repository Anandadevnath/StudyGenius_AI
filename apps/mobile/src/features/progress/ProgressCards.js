import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../components/Text';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { ProgressBar } from '../../components/ProgressBar';
import { useTheme } from '../../theme/ThemeProvider';

/** Completed sessions this week against the weekly target. */
export function WeeklyGoalCard({ goal }) {
  const { colors } = useTheme();
  const reached = goal.done >= goal.target;

  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <View
          style={[
            styles.icon,
            { backgroundColor: reached ? colors.successSoft : colors.primarySoft },
          ]}
        >
          <Ionicons
            name={reached ? 'checkmark-circle' : 'flag-outline'}
            size={18}
            color={reached ? colors.success : colors.primary}
          />
        </View>
        <View style={styles.flex}>
          <Text variant="title" color={colors.textHeading}>
            Weekly goal
          </Text>
          <Text variant="labelSm" color={colors.textMuted}>
            {reached
              ? 'Goal reached. Great work!'
              : `${goal.target - goal.done} more to reach ${goal.target} sessions`}
          </Text>
        </View>
        <Text variant="headlineSm" color={reached ? colors.success : colors.primary}>
          {goal.done}/{goal.target}
        </Text>
      </View>
      <ProgressBar
        progress={goal.percent}
        color={reached ? colors.success : colors.primary}
        height={8}
      />
    </Card>
  );
}

/** Points at the lowest-scoring quiz topic with a one-tap practice button. */
export function WeakestTopicCard({ weakest, onPractice }) {
  const { colors } = useTheme();

  return (
    <Card style={[styles.card, { backgroundColor: colors.warningSoft }]}>
      <View style={styles.row}>
        <View style={[styles.icon, { backgroundColor: colors.surface }]}>
          <Ionicons name="fitness-outline" size={18} color={colors.warning} />
        </View>
        <View style={styles.flex}>
          <Text variant="labelSm" color={colors.textMuted}>
            Needs practice
          </Text>
          <Text variant="title" color={colors.textHeading} numberOfLines={1}>
            {weakest.topic}
          </Text>
          <Text variant="labelSm" color={colors.textMuted}>
            {`Average ${weakest.average}% over ${weakest.count} quiz${weakest.count === 1 ? '' : 'zes'}`}
          </Text>
        </View>
      </View>
      <Button label="Practice this" icon="help-circle-outline" size="sm" onPress={onPractice} />
    </Card>
  );
}

/** Milestone badges; locked ones are dimmed. */
export function AchievementsCard({ achievements }) {
  const { colors } = useTheme();
  const unlockedCount = achievements.filter((item) => item.unlocked).length;

  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <View style={styles.flex}>
          <Text variant="headlineSm" color={colors.textHeading}>
            Achievements
          </Text>
          <Text variant="labelSm" color={colors.textMuted}>
            {unlockedCount} of {achievements.length} unlocked
          </Text>
        </View>
        <Ionicons name="trophy-outline" size={18} color={colors.primary} />
      </View>
      <View style={styles.grid}>
        {achievements.map((item) => (
          <View
            key={item.key}
            style={styles.badgeCell}
            accessible
            accessibilityLabel={`${item.label}. ${item.unlocked ? 'Unlocked' : `Locked. ${item.hint}`}`}
          >
            <View
              style={[
                styles.badge,
                { backgroundColor: item.unlocked ? colors.primarySoft : colors.surfaceAlt },
              ]}
            >
              <Ionicons
                name={item.unlocked ? item.icon : 'lock-closed'}
                size={20}
                color={item.unlocked ? colors.primary : colors.textMuted}
              />
            </View>
            <Text
              variant="labelXs"
              color={item.unlocked ? colors.textHeading : colors.textMuted}
              style={styles.badgeLabel}
              numberOfLines={2}
            >
              {item.label}
            </Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1, gap: 2 },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 },
  badgeCell: { width: '33.33%', alignItems: 'center', gap: 6 },
  badge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeLabel: { textAlign: 'center' },
});
