import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../components/Text';
import { useTheme } from '../../theme/ThemeProvider';

/** Replaces the toolbar while notes are being selected. */
export function SelectionBar({ count, total, onSelectAll, onDelete, onCancel }) {
  const { colors } = useTheme();
  const allSelected = count === total;

  return (
    <View style={[styles.bar, { backgroundColor: colors.primarySoft }]}>
      <Pressable onPress={onCancel} style={styles.icon} accessibilityRole="button" accessibilityLabel="Cancel selection">
        <Ionicons name="close" size={22} color={colors.primary} />
      </Pressable>
      <Text variant="title" color={colors.textHeading} style={styles.flex}>
        {count} selected
      </Text>
      <Pressable onPress={onSelectAll} style={styles.text} accessibilityRole="button">
        <Text variant="labelSm" color={colors.primary}>
          {allSelected ? 'Clear' : 'Select all'}
        </Text>
      </Pressable>
      <Pressable
        onPress={onDelete}
        disabled={count === 0}
        style={[styles.icon, { opacity: count === 0 ? 0.4 : 1 }]}
        accessibilityRole="button"
        accessibilityLabel={`Delete ${count} selected`}
      >
        <Ionicons name="trash-outline" size={22} color={colors.danger} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 14, paddingHorizontal: 4 },
  flex: { flex: 1 },
  icon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  text: { minHeight: 48, paddingHorizontal: 10, justifyContent: 'center' },
});

export default SelectionBar;
