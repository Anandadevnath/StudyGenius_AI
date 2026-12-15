import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../components/Text';
import { useTheme } from '../../theme/ThemeProvider';

export function OptionRow({ option, selected, onPress, disabled = false, tone = null }) {
  const { colors } = useTheme();
  const scale = useRef(new Animated.Value(1)).current;
  const shake = useRef(new Animated.Value(0)).current;

  // Feedback once the answer is revealed: the right option pops, a wrong pick shakes.
  useEffect(() => {
    if (tone === 'correct') {
      Animated.sequence([
        Animated.timing(scale, { toValue: 1.03, duration: 140, useNativeDriver: true }),
        Animated.spring(scale, { toValue: 1, useNativeDriver: true }),
      ]).start();
    } else if (tone === 'incorrect') {
      Animated.sequence(
        [8, -8, 5, -5, 0].map((toValue) => Animated.timing(shake, { toValue, duration: 60, useNativeDriver: true })),
      ).start();
    }
  }, [tone, scale, shake]);

  const toneStyle = {
    correct: { bg: colors.successSoft, border: colors.success, fg: colors.success, icon: 'checkmark-circle' },
    incorrect: { bg: colors.dangerSoft, border: colors.danger, fg: colors.danger, icon: 'close-circle' },
    dim: { bg: colors.surface, border: colors.border, fg: colors.textMuted, icon: 'ellipse-outline' },
  }[tone];

  const bg = toneStyle ? toneStyle.bg : selected ? colors.primarySoft : colors.surface;
  const border = toneStyle ? toneStyle.border : selected ? colors.primary : colors.border;
  const icon = toneStyle ? toneStyle.icon : selected ? 'checkmark-circle' : 'ellipse-outline';
  const iconColor = toneStyle ? toneStyle.fg : selected ? colors.primary : colors.textMuted;
  const filled = selected || (toneStyle && tone !== 'dim');

  return (
    <Animated.View style={{ transform: [{ scale }, { translateX: shake }] }}>
      <Pressable
        onPress={disabled ? undefined : onPress}
        disabled={disabled}
        accessibilityRole="radio"
        accessibilityLabel={`Option ${option.letter}: ${option.text}`}
        accessibilityState={{ selected, disabled }}
        style={({ pressed }) => [
          styles.base,
          { backgroundColor: bg, borderColor: border, opacity: pressed && !disabled ? 0.92 : 1 },
        ]}
      >
        <View
          style={[
            styles.letter,
            { backgroundColor: filled ? (toneStyle ? toneStyle.fg : colors.primary) : colors.surfaceAlt },
          ]}
        >
          <Text variant="label" color={filled ? '#FFFFFF' : colors.textBody}>
            {option.letter}
          </Text>
        </View>
        <Text variant="body" color={tone === 'dim' ? colors.textMuted : colors.textHeading} style={styles.text}>
          {option.text}
        </Text>
        <Ionicons name={icon} size={24} color={iconColor} />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1.5,
  },
  letter: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1 },
});

export default OptionRow;
