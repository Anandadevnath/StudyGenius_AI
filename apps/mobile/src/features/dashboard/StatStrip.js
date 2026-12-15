import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../components/Text';
import { Card } from '../../components/Card';
import { useTheme } from '../../theme/ThemeProvider';

/** Three at-a-glance numbers: [{ key, icon, label, value, tone, onPress }]. */
export function StatStrip({ stats }) {
  const { colors } = useTheme();
  const tones = {
    primary: [colors.primarySoft, colors.primary],
    ai: [colors.aiAccentSoft, colors.aiAccent],
    highlight: [colors.aiHighlightSoft, colors.aiHighlight],
  };

  return (
    <View style={styles.row}>
      {stats.map((stat) => {
        const [bg, fg] = tones[stat.tone] ?? tones.primary;
        return (
          <Card
            key={stat.key}
            containerStyle={styles.cell}
            style={styles.tile}
            onPress={stat.onPress}
            accessibilityLabel={`${stat.label}: ${stat.value}`}
          >
            <View style={[styles.icon, { backgroundColor: bg }]}>
              <Ionicons name={stat.icon} size={16} color={fg} />
            </View>
            <Text variant="headlineSm" color={colors.textHeading}>
              {stat.value}
            </Text>
            <Text variant="labelSm" color={colors.textMuted} numberOfLines={1}>
              {stat.label}
            </Text>
          </Card>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12 },
  cell: { flex: 1 },
  tile: { flex: 1, padding: 12, gap: 4 },
  icon: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});

export default StatStrip;
