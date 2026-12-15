import { Modal, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../components/Text';
import { useTheme } from '../../theme/ThemeProvider';

export function SortMenu({ visible, options, value, onSelect, onClose }) {
  const { colors } = useTheme();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close">
        <Pressable style={[styles.menu, { backgroundColor: colors.surface }]} onPress={() => {}}>
          <Text variant="title" color={colors.textHeading} style={styles.title}>
            Sort materials
          </Text>
          {options.map((option) => {
            const active = value === option.key;
            return (
              <Pressable
                key={option.key}
                style={styles.option}
                onPress={() => onSelect(option.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Ionicons name={option.icon} size={18} color={active ? colors.primary : colors.textMuted} />
                <Text variant="body" color={active ? colors.primary : colors.textBody} style={styles.label}>
                  {option.label}
                </Text>
                {active ? <Ionicons name="checkmark" size={18} color={colors.primary} /> : null}
              </Pressable>
            );
          })}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  menu: { width: '100%', maxWidth: 360, borderRadius: 14, padding: 16 },
  title: { textAlign: 'center', marginBottom: 4 },
  option: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 },
  label: { flex: 1 },
});

export default SortMenu;
