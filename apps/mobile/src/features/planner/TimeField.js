import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../components/Text';
import { useTheme } from '../../theme/ThemeProvider';

export function TimeField({
  label,
  value,
  onChangeText,
  period = 'AM',
  onChangePeriod,
  error,
  placeholder = '9:30',
}) {
  const theme = useTheme();
  const { colors } = theme;
  const [focused, setFocused] = useState(false);

  const borderColor = error ? colors.danger : focused ? colors.primary : colors.border;

  return (
    <View style={styles.wrap}>
      <Text variant="title" color={colors.textHeading} style={styles.label}>
        {label}
      </Text>
      <View
        style={[
          styles.field,
          {
            backgroundColor: colors.surface,
            borderColor,
            borderWidth: focused || error ? 1.5 : 1,
          },
        ]}
      >
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          keyboardType="numbers-and-punctuation"
          maxLength={5}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          accessibilityLabel={label}
          style={[styles.input, { color: colors.textHeading, fontFamily: theme.fontFamilies.body }]}
        />
        <View style={[styles.period, { backgroundColor: colors.surfaceAlt }]}>
          {['AM', 'PM'].map((option) => {
            const active = option === period;
            return (
              <Pressable
                key={option}
                onPress={() => onChangePeriod?.(option)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`${label} ${option}`}
                style={[styles.periodBtn, active && { backgroundColor: colors.primary }]}
              >
                <Text variant="labelXs" color={active ? '#FFFFFF' : colors.textMuted}>
                  {option}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      {error ? (
        <View style={styles.errorRow}>
          <Ionicons name="alert-circle" size={13} color={colors.danger} />
          <Text variant="labelSm" color={colors.danger} style={styles.errorText}>
            {error}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  label: {},
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 54,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  input: { flex: 1, height: '100%', fontSize: 15, padding: 0 },
  period: { flexDirection: 'row', borderRadius: 999, padding: 2, gap: 1 },
  periodBtn: {
    minWidth: 30,
    paddingHorizontal: 7,
    paddingVertical: 5,
    borderRadius: 999,
    alignItems: 'center',
  },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  errorText: { flex: 1 },
});

export default TimeField;
