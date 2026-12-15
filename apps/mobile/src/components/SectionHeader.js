import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from './Text';
import { useTheme } from '../theme/ThemeProvider';

export function SectionHeader({ title, action, onPressAction, eyebrow, icon, style }) {
  const theme = useTheme();

  return (
    <View style={[styles.base, style]}>
      <View style={styles.left}>
        {eyebrow ? (
          <Text variant="labelSm" color={theme.colors.textMuted} style={styles.eyebrow}>
            {eyebrow}
          </Text>
        ) : null}
        <View style={styles.titleRow}>
          {icon ? <Ionicons name={icon} size={18} color={theme.colors.primary} /> : null}
          <Text variant="headlineSm" color={theme.colors.textHeading}>
            {title}
          </Text>
        </View>
      </View>
      {action ? (
        onPressAction ? (
          <Pressable
            onPress={onPressAction}
            accessibilityRole="button"
            hitSlop={10}
          >
            <Text variant="label" color={theme.colors.primary}>
              {action}
            </Text>
          </Pressable>
        ) : (
          <Text variant="label" color={theme.colors.textMuted} style={styles.caption}>
            {action}
          </Text>
        )
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  left: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  eyebrow: { textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 2 },
  caption: { textTransform: 'uppercase', letterSpacing: 0.8 },
});

export default SectionHeader;
