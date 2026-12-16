import { StyleSheet, View } from 'react-native';

import { Text } from '../../components/Text';
import { Badge } from '../../components/Badge';
import { ProgressBar } from '../../components/ProgressBar';
import { Card } from '../../components/Card';
import { useTheme } from '../../theme/ThemeProvider';
import { pluralize } from '../../utils/format';

export function DailyTargetCard({ target, streakDays, onPress }) {
  const theme = useTheme();
  const planned = target.goal > 0;

  return (
    <Card style={styles.base} onPress={onPress} accessibilityLabel="Open study planner">
      <View style={styles.top}>
        <Text variant="labelSm" color={theme.colors.textMuted} style={styles.heading} numberOfLines={1}>
          Today&apos;s study sessions
        </Text>
        <Badge
          label={`${pluralize(streakDays, 'day')} streak`}
          tone={streakDays > 0 ? 'warning' : 'neutral'}
        />
      </View>

      {planned ? (
        <View style={styles.countRow}>
          <Text variant="headlineMd" color={theme.colors.primary}>
            {target.done}
          </Text>
          <Text variant="headlineSm" color={theme.colors.textHeading}>
            {` / ${target.goal}`}
          </Text>
          <Text variant="labelSm" color={theme.colors.textMuted} style={styles.percent}>
            {`${Math.round(target.percent * 100)}%`}
          </Text>
        </View>
      ) : (
        <Text variant="title" color={theme.colors.textHeading}>
          Nothing planned
        </Text>
      )}

      <ProgressBar progress={target.percent} height={8} />

      <Text variant="labelSm" color={theme.colors.textMuted}>
        {planned ? target.remaining : 'Add a session in the Planner'}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  base: { gap: 10 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  heading: { flex: 1 },
  countRow: { flexDirection: 'row', alignItems: 'baseline' },
  percent: { marginLeft: 'auto' },
});

export default DailyTargetCard;
