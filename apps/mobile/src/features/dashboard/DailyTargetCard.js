import { StyleSheet, View } from 'react-native';

import { Text } from '../../components/Text';
import { Badge } from '../../components/Badge';
import { ProgressRing } from '../../components/ProgressRing';
import { Card } from '../../components/Card';
import { useTheme } from '../../theme/ThemeProvider';
import { pluralize } from '../../utils/format';

export function DailyTargetCard({ target, streakDays, onPress }) {
  const theme = useTheme();
  const planned = target.goal > 0;

  return (
    <Card style={styles.base} onPress={onPress} accessibilityLabel="Open study planner">
      <ProgressRing progress={target.percent} size={62} thickness={6} />
      <View style={styles.middle}>
        <Text variant="labelSm" color={theme.colors.textMuted} numberOfLines={1}>
          Today's study sessions
        </Text>
        {planned ? (
          <Text variant="headlineSm" color={theme.colors.textHeading}>
            <Text variant="headlineSm" color={theme.colors.primary}>
              {target.done}
            </Text>
            {` / ${target.goal}`}
          </Text>
        ) : (
          <Text variant="title" color={theme.colors.textHeading} numberOfLines={1}>
            Nothing planned
          </Text>
        )}
        <Text variant="labelSm" color={theme.colors.textMuted} numberOfLines={2}>
          {planned ? target.remaining : 'Add a session in the Planner'}
        </Text>
      </View>
      <Badge
        label={`${pluralize(streakDays, 'day')} streak`}
        tone={streakDays > 0 ? 'warning' : 'neutral'}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  base: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  middle: { flex: 1, gap: 2 },
});

export default DailyTargetCard;
