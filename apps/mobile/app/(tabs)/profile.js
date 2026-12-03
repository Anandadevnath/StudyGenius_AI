import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  TextInput,
  View,
} from 'react-native';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { Text } from '../../src/components/Text';
import { Card } from '../../src/components/Card';
import { Button } from '../../src/components/Button';
import { Screen } from '../../src/components/Screen';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { SegmentedControl } from '../../src/components/SegmentedControl';
import { ConfirmDialog } from '../../src/components/ConfirmDialog';
import { useToast } from '../../src/components/Toast';
import { useTheme } from '../../src/theme/ThemeProvider';
import { useAuthStore } from '../../src/stores/authStore';
import { useNotesStore } from '../../src/stores/notesStore';
import { useProfileSettingsStore } from '../../src/stores/profileSettingsStore';
import { sendPasswordReset } from '../../src/services/firebase/auth';

function initialsFor(name) {
  return (name || 'Student')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export default function ProfileScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { showToast } = useToast();
  const user = useAuthStore((state) => state.user);
  const updateDisplayName = useAuthStore((state) => state.updateDisplayName);
  const actionPending = useAuthStore((state) => state.actionPending);
  const notes = useNotesStore((state) => state.notes);
  const loadNotes = useNotesStore((state) => state.load);
  const {
    dailyReminder,
    summaryStyle,
    loaded: preferencesLoaded,
    saving: preferencesSaving,
    load: loadPreferences,
    setDailyReminder,
    setSummaryStyle,
    reset: resetPreferences,
  } = useProfileSettingsStore();

  const [nameModalVisible, setNameModalVisible] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [signOutVisible, setSignOutVisible] = useState(false);
  const [resetPending, setResetPending] = useState(false);

  useEffect(() => {
    if (!user?.uid) {
      resetPreferences();
      return;
    }
    loadPreferences(user.uid);
    loadNotes(user.uid);
  }, [user?.uid, loadPreferences, loadNotes, resetPreferences]);

  const displayName = user?.displayName?.trim() || user?.email?.split('@')[0] || 'Student';
  const email = user?.email || 'No email address';
  const documentCount = notes.filter((note) => note.ownerUid === user?.uid || !note.ownerUid).length;

  const saveName = async () => {
    try {
      const result = await updateDisplayName(nameDraft);
      setNameModalVisible(false);
      showToast({
        tone: result.profileSynced ? 'success' : 'info',
        title: 'Profile updated',
        message: result.profileSynced
          ? 'Your display name has been saved.'
          : 'Your sign-in name is saved. Cloud profile details will sync when available.',
      });
    } catch (error) {
      showToast({ tone: 'error', title: 'Could not update profile', message: error.message });
    }
  };

  const changeReminder = async (enabled) => {
    try {
      await setDailyReminder(enabled);
      showToast({
        tone: 'success',
        title: enabled ? 'Reminder enabled' : 'Reminder turned off',
        message: enabled
          ? 'We’ll remind you to study every day at 6:00 PM.'
          : 'Your daily study reminder has been canceled.',
      });
    } catch (error) {
      showToast({ tone: 'error', title: 'Reminder not changed', message: error.message });
    }
  };

  const changeSummaryStyle = async (value) => {
    try {
      await setSummaryStyle(value);
    } catch (error) {
      showToast({ tone: 'error', title: 'Preference not saved', message: error.message });
    }
  };

  const sendResetEmail = async () => {
    if (!user?.email) return;
    setResetPending(true);
    try {
      await sendPasswordReset(user.email);
      showToast({
        tone: 'success',
        title: 'Reset email sent',
        message: `Check ${user.email} for a password reset link.`,
      });
    } catch (error) {
      showToast({ tone: 'error', title: 'Could not send email', message: error.message });
    } finally {
      setResetPending(false);
    }
  };

  const doSignOut = async () => {
    setSignOutVisible(false);
    try {
      await useAuthStore.getState().logout();
      showToast({ tone: 'info', title: 'Signed out', message: 'You have been signed out safely.' });
    } catch (error) {
      showToast({
        tone: 'error',
        title: 'Sign out failed',
        message: error?.message || 'Could not sign out. Please try again.',
      });
    }
  };

  return (
    <Screen edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ScreenHeader title="Profile & Settings" showBell={false} />

        <Card style={styles.accountCard}>
          <View style={styles.accountTop}>
            <View style={[styles.avatar, { backgroundColor: colors.primarySoft }]}>
              <Text variant="headlineMd" color={colors.primary} accessibilityLabel="Profile initials">
                {initialsFor(displayName)}
              </Text>
            </View>
            <View style={styles.accountInfo}>
              <Text variant="headlineSm" color={colors.textHeading} numberOfLines={1}>
                {displayName}
              </Text>
              <Text variant="bodySm" color={colors.textMuted} numberOfLines={1}>
                {email}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Edit profile name"
              onPress={() => {
                setNameDraft(user?.displayName ?? '');
                setNameModalVisible(true);
              }}
              style={({ pressed }) => [styles.editButton, { opacity: pressed ? 0.65 : 1 }]}
            >
              <Ionicons name="create-outline" size={20} color={colors.primary} />
            </Pressable>
          </View>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <Pressable
            accessibilityRole="button"
            onPress={sendResetEmail}
            disabled={!user?.email || resetPending}
            style={({ pressed }) => [styles.linkRow, { opacity: pressed || resetPending ? 0.65 : 1 }]}
          >
            <Ionicons name="key-outline" size={18} color={colors.textMuted} />
            <Text variant="title" color={colors.textHeading} style={styles.linkText}>
              Change password
            </Text>
            {resetPending ? (
              <Text variant="labelSm" color={colors.textMuted}>Sending…</Text>
            ) : (
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            )}
          </Pressable>
        </Card>

        <Card style={styles.card}>
          <View style={styles.prefHead}>
            <Text variant="headlineSm" color={colors.textHeading}>
              Study Preferences
            </Text>
            <Text variant="labelSm" color={colors.textMuted}>
              {preferencesSaving ? 'Saving…' : preferencesLoaded ? 'Saved on this device' : 'Loading…'}
            </Text>
          </View>

          <View style={styles.prefRow}>
            <View style={[styles.prefIcon, { backgroundColor: colors.aiHighlightSoft }]}>
              <Ionicons name="notifications-outline" size={18} color={colors.aiHighlight} />
            </View>
            <View style={styles.flex}>
              <Text variant="title" color={colors.textHeading}>
                Daily study reminder
              </Text>
              <Text variant="labelSm" color={colors.textMuted}>
                {Platform.OS === 'web'
                  ? 'Available in the iOS and Android apps'
                  : 'A local notification every day at 6:00 PM'}
              </Text>
            </View>
            <Switch
              value={dailyReminder}
              onValueChange={changeReminder}
              disabled={!preferencesLoaded || preferencesSaving || Platform.OS === 'web'}
              accessibilityLabel="Daily study reminder"
              trackColor={{ true: colors.primary, false: colors.border }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={styles.prefBlock}>
            <View style={styles.prefRow}>
              <View style={[styles.prefIcon, { backgroundColor: colors.primarySoft }]}>
                <Ionicons name="options-outline" size={18} color={colors.primary} />
              </View>
              <View style={styles.flex}>
                <Text variant="title" color={colors.textHeading}>
                  Default summary style
                </Text>
                <Text variant="labelSm" color={colors.textMuted}>
                  Used when you open the summary tool
                </Text>
              </View>
            </View>
            <SegmentedControl
              value={summaryStyle}
              onChange={changeSummaryStyle}
              options={[
                { value: 'concise', label: 'Concise' },
                { value: 'comprehensive', label: 'Detailed' },
              ]}
            />
          </View>
        </Card>

        <Card style={styles.libraryCard}>
          <View style={[styles.prefIcon, { backgroundColor: colors.aiAccentSoft }]}>
            <Ionicons name="folder-open-outline" size={18} color={colors.aiAccent} />
          </View>
          <View style={styles.flex}>
            <Text variant="title" color={colors.textHeading}>
              Your study library
            </Text>
            <Text variant="labelSm" color={colors.textMuted}>
              {documentCount} {documentCount === 1 ? 'document' : 'documents'} in your library
            </Text>
          </View>
          <Button
            label="Open"
            variant="outline"
            size="sm"
            fullWidth={false}
            iconRight="chevron-forward"
            onPress={() => router.push('/(tabs)/library')}
          />
        </Card>

        <Button
          label="Sign Out of Account"
          variant="danger"
          icon="log-out-outline"
          onPress={() => setSignOutVisible(true)}
        />

        <View style={styles.footer}>
          <Ionicons name="sparkles" size={16} color={colors.primary} />
          <Text variant="labelSm" color={colors.textMuted}>
            StudyGenius AI · v{Constants.expoConfig?.version ?? '0.1.0'}
          </Text>
        </View>
      </ScrollView>

      <Modal
        visible={nameModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setNameModalVisible(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setNameModalVisible(false)}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <Pressable
              style={[styles.modalCard, { backgroundColor: colors.surface }]}
              onPress={() => {}}
            >
              <Text variant="headlineSm" color={colors.textHeading}>
                Edit your name
              </Text>
              <Text variant="bodySm" color={colors.textMuted}>
                This name appears across your study workspace.
              </Text>
              <TextInput
                autoFocus
                value={nameDraft}
                onChangeText={setNameDraft}
                placeholder="Your name"
                placeholderTextColor={colors.textMuted}
                returnKeyType="done"
                onSubmitEditing={saveName}
                maxLength={60}
                style={[
                  styles.nameInput,
                  { color: colors.textHeading, borderColor: colors.border, backgroundColor: colors.surfaceAlt },
                ]}
              />
              <View style={styles.modalActions}>
                <Button
                  label="Cancel"
                  variant="outline"
                  style={styles.modalAction}
                  onPress={() => setNameModalVisible(false)}
                />
                <Button
                  label="Save name"
                  loading={actionPending}
                  disabled={!nameDraft.trim()}
                  style={styles.modalAction}
                  onPress={saveName}
                />
              </View>
            </Pressable>
          </KeyboardAvoidingView>
        </Pressable>
      </Modal>

      <ConfirmDialog
        visible={signOutVisible}
        icon="log-out-outline"
        tone="danger"
        title="Sign out?"
        message="You will need to sign in again to access your study materials."
        confirmLabel="Sign Out"
        cancelLabel="Stay"
        onConfirm={doSignOut}
        onCancel={() => setSignOutVisible(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 28, gap: 16 },
  card: { gap: 18 },
  accountCard: { gap: 16 },
  accountTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center' },
  accountInfo: { flex: 1, gap: 3 },
  editButton: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  divider: { height: StyleSheet.hairlineWidth },
  linkRow: { minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 10 },
  linkText: { flex: 1 },
  prefHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  prefRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  prefBlock: { gap: 12 },
  prefIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: 2 },
  libraryCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingTop: 2 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.5)', justifyContent: 'center', padding: 24 },
  modalCard: { width: '100%', maxWidth: 420, alignSelf: 'center', borderRadius: 22, padding: 22, gap: 12 },
  nameInput: { minHeight: 52, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, fontSize: 16 },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  modalAction: { flex: 1 },
});
