import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { Text } from '../../components/Text';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { useTheme } from '../../theme/ThemeProvider';

const FIELDS = [
  {
    key: 'profileName',
    label: 'Name',
    placeholder: 'Your name',
    maxLength: 80,
    autoCapitalize: 'words',
    autoComplete: 'name',
  },
  { key: 'age', label: 'Age', placeholder: 'e.g. 20', maxLength: 3, keyboardType: 'number-pad' },
  {
    key: 'institution',
    label: 'School or institution',
    placeholder: 'University or college',
    maxLength: 100,
    autoCapitalize: 'words',
  },
  {
    key: 'fieldOfStudy',
    label: 'Field of study',
    placeholder: 'e.g. Computer Science',
    maxLength: 100,
    autoCapitalize: 'words',
  },
  {
    key: 'studyLevel',
    label: 'Study level',
    placeholder: 'e.g. 2nd year',
    maxLength: 60,
    autoCapitalize: 'sentences',
  },
];

/** Edit sheet for personal details. `initial` seeds the form each time it opens. */
export function ProfileEditorModal({ visible, initial, saving, disabled, onSave, onClose }) {
  const { colors } = useTheme();
  const [draft, setDraft] = useState(initial);

  useEffect(() => {
    if (visible) setDraft(initial);
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  const dirty = FIELDS.some(({ key }) => (draft[key] ?? '') !== (initial[key] ?? ''));
  const change = (key, value) =>
    setDraft((current) => ({
      ...current,
      [key]: key === 'age' ? value.replace(/[^0-9]/g, '').slice(0, 3) : value,
    }));

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={saving ? undefined : onClose}
    >
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          // Unsaved edits are kept: only an untouched form closes on a backdrop tap.
          onPress={dirty || saving ? undefined : onClose}
          accessibilityLabel="Close"
        />
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
          <Text variant="headlineSm" color={colors.textHeading}>
            Edit personal information
          </Text>
          <Text variant="bodySm" color={colors.textMuted}>
            Your name is used in greetings across the app.
          </Text>
          <ScrollView
            style={styles.fields}
            contentContainerStyle={styles.fieldsContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {FIELDS.map(({ key, ...inputProps }) => (
              <Input
                key={key}
                value={draft[key] ?? ''}
                onChangeText={(value) => change(key, value)}
                editable={!saving}
                {...inputProps}
              />
            ))}
          </ScrollView>
          <View style={styles.actions}>
            <Button
              label="Cancel"
              variant="outline"
              fullWidth={false}
              style={styles.action}
              disabled={saving}
              onPress={onClose}
            />
            <Button
              label="Save details"
              fullWidth={false}
              style={styles.action}
              loading={saving}
              disabled={disabled || saving}
              onPress={() => onSave(draft)}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.48)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: { width: '100%', maxWidth: 440, maxHeight: '92%', borderRadius: 24, padding: 20, gap: 12 },
  handle: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 4 },
  fields: { flexShrink: 1 },
  fieldsContent: { gap: 12, paddingBottom: 4 },
  actions: { flexDirection: 'row', gap: 12, width: '100%', marginTop: 4 },
  action: { flex: 1 },
});

export default ProfileEditorModal;
