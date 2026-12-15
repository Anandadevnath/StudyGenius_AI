import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../components/Text';
import { useTheme } from '../../theme/ThemeProvider';

/** A tappable form row that shows a chosen value and opens a native picker. */
export function PickerField({ label, value, placeholder, icon, error, onPress }) {
  const { colors } = useTheme();

  return (
    <View style={styles.wrap}>
      <Text variant="title" color={colors.textHeading}>
        {label}
      </Text>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value || placeholder}`}
        style={[
          styles.field,
          {
            backgroundColor: colors.surface,
            borderColor: error ? colors.danger : colors.border,
            borderWidth: error ? 1.5 : 1,
          },
        ]}
      >
        <Ionicons name={icon} size={20} color={colors.iconMuted} />
        <Text variant="body" color={value ? colors.textHeading : colors.textMuted} style={styles.value}>
          {value || placeholder}
        </Text>
        <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
      </Pressable>
      {error ? (
        <Text variant="labelSm" color={colors.danger}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  value: { flex: 1 },
});

export default PickerField;
