import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../../components/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { MAX_FILE_SIZE_BYTES } from '../../services/firebase/fileValidation';
import { formatBytes } from '../../utils/format';

/** Bottom sheet that asks where the new note comes from. */
export function UploadOptionsSheet({ visible, onClose, onCamera, onGallery }) {
  const { colors } = useTheme();
  const options = [
    { key: 'camera', title: 'Take a photo', sub: 'Capture a page with your camera', icon: 'camera-outline', bg: colors.primarySoft, fg: colors.primary, onPress: onCamera },
    { key: 'gallery', title: 'Choose from gallery', sub: 'Select an image already on your device', icon: 'images-outline', bg: colors.aiHighlightSoft, fg: colors.aiHighlight, onPress: onGallery },
  ];

  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close upload options" />
        <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
          <View style={styles.heading}>
            <Text variant="headlineSm" color={colors.textHeading}>
              Add study material
            </Text>
            <Text variant="bodySm" color={colors.textMuted}>
              JPG, PNG or WEBP, up to {formatBytes(MAX_FILE_SIZE_BYTES)}.
            </Text>
          </View>
          {options.map((option) => (
            <Pressable
              key={option.key}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.option,
                { backgroundColor: colors.surfaceAlt, borderColor: colors.border, opacity: pressed ? 0.75 : 1 },
              ]}
              onPress={() => {
                onClose();
                option.onPress();
              }}
            >
              <View style={[styles.optionIcon, { backgroundColor: option.bg }]}>
                <Ionicons name={option.icon} size={22} color={option.fg} />
              </View>
              <View style={styles.optionCopy}>
                <Text variant="title" color={colors.textHeading}>
                  {option.title}
                </Text>
                <Text variant="labelSm" color={colors.textMuted}>
                  {option.sub}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
          ))}
          <Pressable style={({ pressed }) => [styles.cancel, { opacity: pressed ? 0.65 : 1 }]} onPress={onClose} accessibilityRole="button">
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
  sheet: { borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 34, gap: 12, elevation: 16 },
  handle: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 4 },
  heading: { gap: 4, marginBottom: 4 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 76, padding: 12, borderWidth: 1, borderRadius: 18 },
  optionIcon: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  optionCopy: { flex: 1, gap: 3 },
  cancel: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
});

export default UploadOptionsSheet;
