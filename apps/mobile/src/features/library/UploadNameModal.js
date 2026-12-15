import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '../../components/Text';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { useTheme } from '../../theme/ThemeProvider';
import { formatBytes } from '../../utils/format';

/** Name a picked file, then upload it. */
export function UploadNameModal({ visible, file, title, onTitleChange, saving, progress, onSave, onClose }) {
  const { colors } = useTheme();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <Pressable style={StyleSheet.absoluteFill} onPress={saving ? undefined : onClose} accessibilityLabel="Close" />
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <Text variant="title" color={colors.textHeading} style={styles.title}>
            Name your study material
          </Text>
          <Text variant="bodySm" color={colors.textMuted} style={styles.info}>
            Original file: {file?.name || 'Selected file'}
            {file?.size ? ` · ${formatBytes(file.size)}` : ''}
          </Text>
          <Input
            label="File name"
            icon="document-text-outline"
            style={styles.input}
            value={title}
            onChangeText={onTitleChange}
            placeholder="e.g. Biology lecture notes"
            autoCapitalize="sentences"
            autoFocus
            maxLength={100}
            editable={!saving}
            returnKeyType="done"
            onSubmitEditing={onSave}
          />
          {saving ? (
            <View style={styles.progressRow}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text variant="bodySm" color={colors.textMuted}>
                Uploading… {progress}%
              </Text>
            </View>
          ) : null}
          <View style={styles.actions}>
            <Button label="Cancel" variant="outline" fullWidth={false} style={styles.action} disabled={saving} onPress={onClose} />
            <Button
              label="Save & Upload"
              fullWidth={false}
              style={styles.action}
              loading={saving}
              disabled={!title.trim() || saving}
              onPress={onSave}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 340, borderRadius: 22, padding: 22, alignItems: 'center', gap: 14 },
  title: { textAlign: 'center', marginBottom: 4 },
  info: { textAlign: 'center', marginBottom: 8 },
  input: { width: '100%' },
  progressRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  actions: { flexDirection: 'row', gap: 12, width: '100%', marginTop: 4 },
  action: { flex: 1 },
});

export default UploadNameModal;
