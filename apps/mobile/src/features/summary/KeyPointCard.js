import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../components/Text';
import { Badge } from '../../components/Badge';
import { Card } from '../../components/Card';
import { useTheme } from '../../theme/ThemeProvider';

/** One key point. Tap the header to collapse or expand the body. */
export function KeyPointCard({ point, index, collapsed = false, onToggle }) {
  const { colors } = useTheme();

  return (
    <Card style={styles.base}>
      <Pressable
        style={styles.head}
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={`${collapsed ? 'Expand' : 'Collapse'} ${point.title}`}
        accessibilityState={{ expanded: !collapsed }}
      >
        <View style={[styles.number, { backgroundColor: colors.primarySoft }]}>
          <Text variant="title" color={colors.primary}>
            {point.n ?? index + 1}
          </Text>
        </View>
        <Text variant="title" color={colors.textHeading} style={styles.flex}>
          {point.title}
        </Text>
        <Ionicons name={collapsed ? 'chevron-down' : 'chevron-up'} size={18} color={colors.textMuted} />
      </Pressable>
      {collapsed ? null : (
        <>
          <Text variant="bodySm" color={colors.textBody}>
            {point.body}
          </Text>
          {point.chips?.length ? (
            <View style={styles.chipRow}>
              {point.chips.map((c) => (
                <Badge key={c} label={c} tone="primary" />
              ))}
            </View>
          ) : null}
          {point.formula ? (
            <View style={[styles.formula, { backgroundColor: colors.aiAccentSoft }]}>
              <Text variant="labelSm" color={colors.textBody} style={styles.flex}>
                {point.formula}
              </Text>
              <Ionicons name="calculator-outline" size={16} color={colors.aiAccent} />
            </View>
          ) : null}
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  base: { gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 36 },
  flex: { flex: 1 },
  number: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  chipRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  formula: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 12 },
});

export default KeyPointCard;
