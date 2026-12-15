import { StyleSheet, View } from 'react-native';

import { Text } from '../../components/Text';
import { Badge } from '../../components/Badge';
import { ProgressRing } from '../../components/ProgressRing';
import { Card } from '../../components/Card';
import { useTheme } from '../../theme/ThemeProvider';
import { pluralize } from '../../utils/format';

export function DailyTargetCard({ target, streakDays, onPress }) {
  const theme = useTheme();

  return (
    <Card style={styles.base} onPress={onPress} accessibilityLabel="Open study planner">
      <ProgressRing progress={target.percent} size={62} thickness={6} />
      <View style={styles.middle}>
        <Text variant="labelSm" color={theme.colors.textHeading}>
          Today's Study Sessions
        </Text>
        <Text variant="headlineSm" color={theme.colors.textHeading}>
          <Text variant="headlineSm" color={theme.colors.primary}>
            {target.done}
          </Text>
          {` / ${target.goal}`}
        </Text>
        <Text variant="labelSm" color={theme.colors.textMuted}>
          {target.remaining}
        </Text>
      </View>
      <View style={styles.right}>
        <Badge label={`🔥 ${pluralize(streakDays, 'Day')}`} tone="warning" />
        <Text variant="labelSm" color={theme.colors.textMuted} style={styles.keep}>
          {streakDays > 0 ? 'Keep it rolling!' : 'Finish a session to start'}
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  base: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  middle: { flex: 1, gap: 2 },
  right: { alignItems: 'center', gap: 6 },
  keep: { fontSize: 12 },
});

export default DailyTargetCard;
