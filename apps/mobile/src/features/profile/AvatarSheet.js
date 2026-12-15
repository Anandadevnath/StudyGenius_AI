import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../components/Text';
import { useTheme } from '../../theme/ThemeProvider';

/** Bottom sheet for choosing, taking or removing the profile photo. */
export function AvatarSheet({ visible, hasPhoto, onChoose, onRemove, onClose }) {
  const { colors } = useTheme();
  const options = [
    {
      key: 'gallery',
      label: 'Choose from gallery',
      icon: 'images-outline',
      bg: colors.primarySoft,
      fg: colors.primary,
    },
    {
      key: 'camera',
      label: 'Take a photo',
      icon: 'camera-outline',
      bg: colors.aiAccentSoft,
      fg: colors.aiAccent,
    },
  ];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
          <Text variant="headlineSm" color={colors.textHeading}>
            Profile photo
          </Text>
          <Text variant="bodySm" color={colors.textMuted} style={styles.hint}>
            Choose a photo that stays private to this device and account.
          </Text>
          {options.map((option) => (
            <Pressable
              key={option.key}
              style={[styles.option, { backgroundColor: colors.surfaceAlt }]}
              onPress={() => onChoose(option.key)}
              accessibilityRole="button"
            >
              <View style={[styles.optionIcon, { backgroundColor: option.bg }]}>
                <Ionicons name={option.icon} size={20} color={option.fg} />
              </View>
              <Text variant="title" color={colors.textHeading} style={styles.optionLabel}>
                {option.label}
              </Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
          ))}
          {hasPhoto ? (
            <Pressable style={styles.remove} onPress={onRemove} accessibilityRole="button">
              <Ionicons name="trash-outline" size={17} color={colors.danger} />
              <Text variant="title" color={colors.danger}>
                Remove current photo
              </Text>
            </Pressable>
          ) : null}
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
  backdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.48)', justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 32,
    gap: 12,
  },
  handle: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 4 },
  hint: { marginTop: -8 },
  option: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 16,
  },
  optionIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionLabel: { flex: 1 },
  remove: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  cancel: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});

export default AvatarSheet;
