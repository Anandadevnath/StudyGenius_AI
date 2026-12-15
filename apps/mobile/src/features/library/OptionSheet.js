import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../components/Text';
import { useTheme } from '../../theme/ThemeProvider';

/**
 * Bottom sheet with a list of choices.
 * options: [{key, label, sub, icon, tone: 'default'|'danger', fg, bg, disabled, onPress}]
 */
export function OptionSheet({ visible, title, subtitle, options, onClose }) {
  const { colors } = useTheme();

  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
        <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
          <View style={styles.heading}>
            <Text variant="headlineSm" color={colors.textHeading} numberOfLines={1}>
              {title}
            </Text>
            {subtitle ? (
              <Text variant="bodySm" color={colors.textMuted} numberOfLines={2}>
                {subtitle}
              </Text>
            ) : null}
          </View>
          {options.map((option) => {
            const danger = option.tone === 'danger';
            const fg = option.fg ?? (danger ? colors.danger : colors.primary);
            return (
              <Pressable
                key={option.key}
                disabled={option.disabled}
                accessibilityRole="button"
                accessibilityState={{ disabled: Boolean(option.disabled) }}
                style={({ pressed }) => [
                  styles.option,
                  {
                    backgroundColor: colors.surfaceAlt,
                    borderColor: colors.border,
                    opacity: option.disabled ? 0.5 : pressed ? 0.75 : 1,
                  },
                ]}
                onPress={() => {
                  onClose();
                  option.onPress();
                }}
              >
                <View style={[styles.icon, { backgroundColor: option.bg ?? (danger ? colors.dangerSoft : colors.primarySoft) }]}>
                  <Ionicons name={option.icon} size={20} color={fg} />
                </View>
                <View style={styles.copy}>
                  <Text variant="title" color={danger ? colors.danger : colors.textHeading}>
                    {option.label}
                  </Text>
                  {option.sub ? (
                    <Text variant="labelSm" color={colors.textMuted}>
                      {option.sub}
                    </Text>
                  ) : null}
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              </Pressable>
            );
          })}
          <Pressable style={styles.cancel} onPress={onClose} accessibilityRole="button">
            <Text variant="title" color={colors.textMuted}>
              Cancel
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(8, 15, 30, 0.5)' },
  sheet: { borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 30, gap: 10, elevation: 16 },
  handle: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 4 },
  heading: { gap: 3, marginBottom: 4 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, padding: 10, borderWidth: 1, borderRadius: 16 },
  icon: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, gap: 2 },
  cancel: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
});

export default OptionSheet;
