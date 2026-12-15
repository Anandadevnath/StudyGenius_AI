import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '../../components/Text';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { useTheme } from '../../theme/ThemeProvider';

export function RenameModal({ visible, title, onTitleChange, onSave, onClose }) {
  const { colors } = useTheme();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <Text variant="title" color={colors.textHeading} style={styles.title}>
            Rename note
          </Text>
          <Input
            style={styles.input}
            value={title}
            onChangeText={onTitleChange}
            placeholder="Enter a new name"
            autoCapitalize="sentences"
            autoFocus
            returnKeyType="done"
            onSubmitEditing={onSave}
          />
          <View style={styles.actions}>
            <Button label="Cancel" variant="outline" fullWidth={false} style={styles.action} onPress={onClose} />
            <Button label="Save" fullWidth={false} style={styles.action} onPress={onSave} />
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
  input: { width: '100%' },
  actions: { flexDirection: 'row', gap: 12, width: '100%', marginTop: 4 },
  action: { flex: 1 },
});

export default RenameModal;
