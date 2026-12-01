import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../components/Text';
import { useTheme } from '../../theme/ThemeProvider';

export function OptionRow({ option, selected, onPress, disabled = false, tone = null }) {
  const theme = useTheme();
  const { colors } = theme;

  const toneStyle = {
    correct: { bg: colors.successSoft, border: colors.success, fg: colors.success, icon: 'checkmark-circle' },
    incorrect: { bg: colors.dangerSoft, border: colors.danger, fg: colors.danger, icon: 'close-circle' },
    dim: { bg: colors.surface, border: colors.border, fg: colors.textMuted, icon: 'ellipse-outline' },
  }[tone];

  const bg = toneStyle ? toneStyle.bg : selected ? colors.primarySoft : colors.surface;
  const border = toneStyle ? toneStyle.border : selected ? colors.primary : colors.border;
  const icon = toneStyle ? toneStyle.icon : selected ? 'checkmark-circle' : 'ellipse-outline';
  const iconColor = toneStyle ? toneStyle.fg : selected ? colors.primary : colors.border;

  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: bg,
          borderColor: border,
          borderLeftColor: border,
          opacity: pressed && !disabled ? 0.95 : 1,
        },
      ]}
    >
      <View style={[styles.letter, { backgroundColor: selected || toneStyle ? (toneStyle ? toneStyle.fg : colors.primary) : colors.surfaceAlt }]}>
        <Text variant="label" color={selected || toneStyle ? '#FFFFFF' : colors.textBody}>
          {option.letter}
        </Text>
      </View>
      <Text variant="body" color={colors.textHeading} style={styles.text}>
        {option.text}
      </Text>
      <Ionicons name={icon} size={24} color={iconColor} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderLeftWidth: 4,
  },
  letter: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1 },
});

export default OptionRow;
