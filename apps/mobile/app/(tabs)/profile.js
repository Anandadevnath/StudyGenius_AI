import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from 'react-native';
import Constants from 'expo-constants';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { Text } from '../../src/components/Text';
import { Input } from '../../src/components/Input';
import { Card } from '../../src/components/Card';
import { Button } from '../../src/components/Button';
import { Screen } from '../../src/components/Screen';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { ProfileAvatar } from '../../src/components/ProfileAvatar';
import { SegmentedControl } from '../../src/components/SegmentedControl';
import { ConfirmDialog } from '../../src/components/ConfirmDialog';
import { useToast } from '../../src/components/Toast';
import { useTheme } from '../../src/theme/ThemeProvider';
import { useAuthStore } from '../../src/stores/authStore';
import { useNotesStore } from '../../src/stores/notesStore';
import { useProfileSettingsStore } from '../../src/stores/profileSettingsStore';
import { sendPasswordReset } from '../../src/services/firebase/auth';

export default function ProfileScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { showToast } = useToast();
  const user = useAuthStore((state) => state.user);
  const notes = useNotesStore((state) => state.notes);
  const loadNotes = useNotesStore((state) => state.load);
  const {
    dailyReminder,
    summaryStyle,
    avatarData,
    avatarAccent,
    profileName,
    age,
    institution,
    fieldOfStudy,
    studyLevel,
    loaded: preferencesLoaded,
    saving: preferencesSaving,
    load: loadPreferences,
    setDailyReminder,
    setSummaryStyle,
    setAvatarData,
    setAvatarAccent,
    setProfileDetails,
    reset: resetPreferences,
  } = useProfileSettingsStore();

  const [signOutVisible, setSignOutVisible] = useState(false);
  const [resetPending, setResetPending] = useState(false);
  const [avatarMenuVisible, setAvatarMenuVisible] = useState(false);
  const [avatarSaving, setAvatarSaving] = useState(false);
  const [profileEditorVisible, setProfileEditorVisible] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileDraft, setProfileDraft] = useState({
    profileName: '',
    age: '',
    institution: '',
    fieldOfStudy: '',
    studyLevel: '',
  });

  useEffect(() => {
    if (!user?.uid) {
      resetPreferences();
      return;
    }
    loadPreferences(user.uid);
    loadNotes(user.uid);
  }, [user?.uid, loadPreferences, loadNotes, resetPreferences]);

  const email = user?.email || 'No email address';
  const visibleName = profileName.trim() || user?.displayName?.trim() || 'StudyGenius Learner';
  const documentCount = notes.filter((note) => note.ownerUid === user?.uid || !note.ownerUid).length;
  const avatarAccents = [
    { key: 'primary', background: colors.primarySoft, foreground: colors.primary, label: 'Indigo' },
    { key: 'violet', background: colors.aiHighlightSoft, foreground: colors.aiHighlight, label: 'Violet' },
    { key: 'cyan', background: colors.aiAccentSoft, foreground: colors.aiAccent, label: 'Cyan' },
    { key: 'green', background: colors.successSoft, foreground: colors.success, label: 'Green' },
  ];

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

  const chooseAvatar = async (source) => {
    setAvatarMenuVisible(false);
    setAvatarSaving(true);
    try {
      if (source === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (permission.status !== 'granted') {
          throw new Error('Allow camera access to take a profile photo.');
        }
      } else {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (permission.status !== 'granted') {
          throw new Error('Allow photo access to choose a profile image.');
        }
      }

      const pickerOptions = {
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.65,
        base64: true,
      };
      const result = source === 'camera'
        ? await ImagePicker.launchCameraAsync(pickerOptions)
        : await ImagePicker.launchImageLibraryAsync(pickerOptions);
      if (result.canceled) return;

      const asset = result.assets?.[0];
      if (!asset?.base64) {
        throw new Error('Could not read that image. Please choose another photo.');
      }
      const mimeType = asset.mimeType || 'image/jpeg';
      await setAvatarData(`data:${mimeType};base64,${asset.base64}`);
      showToast({ tone: 'success', title: 'Profile photo updated', message: 'Your photo is saved for this account on this device.' });
    } catch (error) {
      showToast({ tone: 'error', title: 'Could not update photo', message: error?.message || 'Try another image.' });
    } finally {
      setAvatarSaving(false);
    }
  };

  const removeAvatar = async () => {
    setAvatarMenuVisible(false);
    try {
      await setAvatarData(null);
      showToast({ tone: 'success', title: 'Profile photo removed', message: 'Your initials are shown again.' });
    } catch (error) {
      showToast({ tone: 'error', title: 'Could not remove photo', message: error?.message || 'Please try again.' });
    }
  };

  const changeAvatarAccent = async (value) => {
    try {
      await setAvatarAccent(value);
    } catch (error) {
      showToast({ tone: 'error', title: 'Color not saved', message: error?.message || 'Please try again.' });
    }
  };

  const openProfileEditor = () => {
    setProfileDraft({
      profileName: profileName || user?.displayName || '',
      age: age || '',
      institution: institution || '',
      fieldOfStudy: fieldOfStudy || '',
      studyLevel: studyLevel || '',
    });
    setProfileEditorVisible(true);
  };

  const closeProfileEditor = () => {
    if (!profileSaving) setProfileEditorVisible(false);
  };

  const saveProfileDetails = async () => {
    if (profileSaving) return;
    setProfileSaving(true);
    try {
      await setProfileDetails(profileDraft);
      setProfileEditorVisible(false);
      showToast({ tone: 'success', title: 'Profile updated', message: 'Your personal details are saved on this device.' });
    } catch (error) {
      showToast({ tone: 'error', title: 'Profile not saved', message: error?.message || 'Check the details and try again.' });
    } finally {
      setProfileSaving(false);
    }
  };

  const profileDetails = [
    { label: 'Age', value: age ? `${age} years` : '' },
    { label: 'Institution', value: institution },
    { label: 'Field of study', value: fieldOfStudy },
    { label: 'Study level', value: studyLevel },
  ].filter((detail) => detail.value);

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
            <ProfileAvatar
              size={68}
              editable
              busy={avatarSaving || !preferencesLoaded}
              onPress={() => setAvatarMenuVisible(true)}
            />
            <View style={styles.accountInfo}>
              <Text variant="headlineSm" color={colors.textHeading} numberOfLines={1}>
                {visibleName}
              </Text>
              <Text variant="bodySm" color={colors.textMuted} numberOfLines={1}>
                {email}
              </Text>
            </View>
          </View>
          <View style={styles.avatarAccentBlock}>
            <View style={styles.avatarAccentCopy}>
              <Text variant="title" color={colors.textHeading}>Avatar color</Text>
              <Text variant="labelSm" color={colors.textMuted}>Personalize your initials background</Text>
            </View>
            <View style={styles.accentChoices}>
              {avatarAccents.map((accent) => (
                <Pressable
                  key={accent.key}
                  accessibilityRole="button"
                  accessibilityLabel={`${accent.label} avatar color`}
                  accessibilityState={{ selected: avatarAccent === accent.key }}
                  onPress={() => changeAvatarAccent(accent.key)}
                  disabled={!preferencesLoaded || preferencesSaving}
                  style={[styles.accentChoice, { borderColor: avatarAccent === accent.key ? accent.foreground : 'transparent' }]}
                >
                  <View style={[styles.accentSwatch, { backgroundColor: accent.foreground }]}>
                    {avatarAccent === accent.key ? <Ionicons name="checkmark" size={15} color="#FFFFFF" /> : null}
                  </View>
                </Pressable>
              ))}
            </View>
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

        <Card style={styles.personalCard}>
          <View style={styles.personalHeader}>
            <View style={styles.flex}>
              <Text variant="headlineSm" color={colors.textHeading}>Personal information</Text>
              <Text variant="labelSm" color={colors.textMuted}>Shown on your profile only</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Edit personal information"
              onPress={openProfileEditor}
              disabled={!preferencesLoaded || profileSaving}
              style={styles.editDetailsButton}
            >
              <Ionicons name="create-outline" size={16} color={colors.primary} />
              <Text variant="labelSm" color={colors.primary}>Edit</Text>
            </Pressable>
          </View>
          {profileDetails.length ? (
            <View style={styles.personalRows}>
              {profileDetails.map((detail) => (
                <View key={detail.label} style={styles.personalRow}>
                  <Text variant="labelSm" color={colors.textMuted}>{detail.label}</Text>
                  <Text variant="bodySm" color={colors.textHeading} style={styles.personalValue}>{detail.value}</Text>
                </View>
              ))}
            </View>
          ) : (
            <Text variant="bodySm" color={colors.textMuted}>
              Add your age, institution, and study details to complete your profile.
            </Text>
          )}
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

      <Modal
        visible={avatarMenuVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setAvatarMenuVisible(false)}
      >
        <Pressable style={styles.avatarModalBackdrop} onPress={() => setAvatarMenuVisible(false)}>
          <Pressable
            style={[styles.avatarModal, { backgroundColor: colors.surface }]}
            onPress={() => {}}
          >
            <View style={styles.avatarModalHandle} />
            <Text variant="headlineSm" color={colors.textHeading}>Profile photo</Text>
            <Text variant="bodySm" color={colors.textMuted} style={styles.avatarModalHint}>
              Choose a photo that stays private to this device and account.
            </Text>
            <Pressable
              style={[styles.avatarOption, { backgroundColor: colors.surfaceAlt }]}
              onPress={() => chooseAvatar('gallery')}
            >
              <View style={[styles.avatarOptionIcon, { backgroundColor: colors.primarySoft }]}>
                <Ionicons name="images-outline" size={20} color={colors.primary} />
              </View>
              <Text variant="title" color={colors.textHeading} style={styles.avatarOptionLabel}>Choose from gallery</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
            <Pressable
              style={[styles.avatarOption, { backgroundColor: colors.surfaceAlt }]}
              onPress={() => chooseAvatar('camera')}
            >
              <View style={[styles.avatarOptionIcon, { backgroundColor: colors.aiAccentSoft }]}>
                <Ionicons name="camera-outline" size={20} color={colors.aiAccent} />
              </View>
              <Text variant="title" color={colors.textHeading} style={styles.avatarOptionLabel}>Take a photo</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
            {avatarData ? (
              <Pressable style={styles.removeAvatarAction} onPress={removeAvatar}>
                <Ionicons name="trash-outline" size={17} color={colors.danger} />
                <Text variant="title" color={colors.danger}>Remove current photo</Text>
              </Pressable>
            ) : null}
            <Pressable style={styles.avatarCancel} onPress={() => setAvatarMenuVisible(false)}>
              <Text variant="title" color={colors.textMuted}>Cancel</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={profileEditorVisible}
        transparent
        animationType="slide"
        onRequestClose={closeProfileEditor}
      >
        <Pressable style={styles.profileEditBackdrop} onPress={closeProfileEditor}>
          <KeyboardAvoidingView
            style={styles.profileEditFrame}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <Pressable
              style={[styles.profileEditCard, { backgroundColor: colors.surface }]}
              onPress={() => {}}
            >
              <View style={styles.avatarModalHandle} />
              <Text variant="headlineSm" color={colors.textHeading}>Edit personal information</Text>
              <Text variant="bodySm" color={colors.textMuted}>
                These details appear in your Profile, not in your Home greeting.
              </Text>
              <ScrollView
                style={styles.profileEditFields}
                contentContainerStyle={styles.profileEditFieldsContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                <Input
                  label="Name"
                  value={profileDraft.profileName}
                  onChangeText={(value) => setProfileDraft((draft) => ({ ...draft, profileName: value }))}
                  placeholder="Your name"
                  autoCapitalize="words"
                  autoComplete="name"
                  maxLength={80}
                  editable={!profileSaving}
                />
                <Input
                  label="Age"
                  value={profileDraft.age}
                  onChangeText={(value) => setProfileDraft((draft) => ({ ...draft, age: value.replace(/[^0-9]/g, '').slice(0, 3) }))}
                  placeholder="e.g. 20"
                  keyboardType="number-pad"
                  maxLength={3}
                  editable={!profileSaving}
                />
                <Input
                  label="School or institution"
                  value={profileDraft.institution}
                  onChangeText={(value) => setProfileDraft((draft) => ({ ...draft, institution: value }))}
                  placeholder="University or college"
                  autoCapitalize="words"
                  maxLength={100}
                  editable={!profileSaving}
                />
                <Input
                  label="Field of study"
                  value={profileDraft.fieldOfStudy}
                  onChangeText={(value) => setProfileDraft((draft) => ({ ...draft, fieldOfStudy: value }))}
                  placeholder="e.g. Computer Science"
                  autoCapitalize="words"
                  maxLength={100}
                  editable={!profileSaving}
                />
                <Input
                  label="Study level"
                  value={profileDraft.studyLevel}
                  onChangeText={(value) => setProfileDraft((draft) => ({ ...draft, studyLevel: value }))}
                  placeholder="e.g. 2nd year"
                  autoCapitalize="sentences"
                  maxLength={60}
                  editable={!profileSaving}
                />
              </ScrollView>
              <View style={styles.renameActions}>
                <Button
                  label="Cancel"
                  variant="outline"
                  fullWidth={false}
                  style={styles.renameAction}
                  disabled={profileSaving}
                  onPress={closeProfileEditor}
                />
                <Button
                  label="Save details"
                  fullWidth={false}
                  style={styles.renameAction}
                  loading={profileSaving}
                  disabled={!preferencesLoaded || profileSaving}
                  onPress={saveProfileDetails}
                />
              </View>
            </Pressable>
          </KeyboardAvoidingView>
        </Pressable>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 28, gap: 16 },
  card: { gap: 18 },
  accountCard: { gap: 16 },
  personalCard: { gap: 14 },
  personalHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  editDetailsButton: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8 },
  personalRows: { gap: 12 },
  personalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 16 },
  personalValue: { flex: 1, textAlign: 'right' },
  accountTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarAccentBlock: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  avatarAccentCopy: { flex: 1, gap: 2 },
  accentChoices: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  accentChoice: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  accentSwatch: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  accountInfo: { flex: 1, gap: 3 },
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
  avatarModalBackdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.48)', justifyContent: 'flex-end' },
  avatarModal: { borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 32, gap: 12 },
  avatarModalHandle: { width: 38, height: 4, borderRadius: 2, backgroundColor: '#94A3B8', alignSelf: 'center', marginBottom: 4 },
  avatarModalHint: { marginTop: -8 },
  avatarOption: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 16 },
  avatarOptionIcon: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  avatarOptionLabel: { flex: 1 },
  removeAvatarAction: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  avatarCancel: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  profileEditBackdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.48)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  profileEditFrame: { width: '100%', maxWidth: 440, alignItems: 'center' },
  profileEditCard: { width: '100%', maxHeight: '92%', borderRadius: 24, padding: 20, gap: 12 },
  profileEditFields: { flexShrink: 1 },
  profileEditFieldsContent: { gap: 12, paddingBottom: 4 },
  renameActions: { flexDirection: 'row', gap: 12, width: '100%', marginTop: 4 },
  renameAction: { flex: 1 },
});
