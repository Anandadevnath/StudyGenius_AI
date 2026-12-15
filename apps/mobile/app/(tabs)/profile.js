import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Constants from 'expo-constants';
import * as ImagePicker from 'expo-image-picker';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { Text } from '../../src/components/Text';
import { Card } from '../../src/components/Card';
import { Button } from '../../src/components/Button';
import { Screen } from '../../src/components/Screen';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { ProfileAvatar } from '../../src/components/ProfileAvatar';
import { SegmentedControl } from '../../src/components/SegmentedControl';
import { ConfirmDialog } from '../../src/components/ConfirmDialog';
import { FadeInView } from '../../src/components/FadeInView';
import { Toggle } from '../../src/components/Toggle';
import { useToast } from '../../src/components/Toast';
import { AvatarSheet } from '../../src/features/profile/AvatarSheet';
import { ProfileEditorModal } from '../../src/features/profile/ProfileEditorModal';
import { getAvatarAccents } from '../../src/features/profile/avatarAccents';
import { getDayStreak } from '../../src/features/progress/progressUtils';
import { useDisplayName } from '../../src/hooks/useDisplayName';
import { useTheme } from '../../src/theme/ThemeProvider';
import { useAuthStore } from '../../src/stores/authStore';
import { useNotesStore } from '../../src/stores/notesStore';
import { usePlannerStore, formatTime12 } from '../../src/stores/plannerStore';
import { useProfileSettingsStore } from '../../src/stores/profileSettingsStore';
import { sendPasswordReset } from '../../src/services/firebase/auth';

const RESET_COOLDOWN_MS = 60000;
const pad2 = (n) => String(n).padStart(2, '0');

function SectionLabel({ children }) {
  const { colors } = useTheme();
  return (
    <Text variant="labelSm" color={colors.textMuted} style={styles.sectionLabel}>
      {children}
    </Text>
  );
}

export default function ProfileScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { showToast } = useToast();
  const user = useAuthStore((state) => state.user);
  const notes = useNotesStore((state) => state.notes);
  const notesHasMore = useNotesStore((state) => state.hasMore);
  const loadNotes = useNotesStore((state) => state.load);
  const sessions = usePlannerStore((state) => state.sessions);
  const loadPlanner = usePlannerStore((state) => state.load);
  const displayName = useDisplayName();
  const {
    dailyReminder,
    reminderHour,
    reminderMinute,
    themeMode,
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
    setReminderTime,
    setThemeMode,
    setSummaryStyle,
    setAvatarData,
    setAvatarAccent,
    setProfileDetails,
    reset: resetPreferences,
  } = useProfileSettingsStore();

  const [signOutVisible, setSignOutVisible] = useState(false);
  const [resetConfirmVisible, setResetConfirmVisible] = useState(false);
  const [resetPending, setResetPending] = useState(false);
  const [resetCooling, setResetCooling] = useState(false);
  const [avatarMenuVisible, setAvatarMenuVisible] = useState(false);
  const [avatarSaving, setAvatarSaving] = useState(false);
  const [profileEditorVisible, setProfileEditorVisible] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [pickingTime, setPickingTime] = useState(false);
  const coolTimer = useRef(null);

  useEffect(() => () => clearTimeout(coolTimer.current), []);

  useEffect(() => {
    if (!user?.uid) {
      resetPreferences();
      return;
    }
    loadPreferences(user.uid);
    loadNotes(user.uid);
    loadPlanner(user.uid);
  }, [user?.uid, loadPreferences, loadNotes, loadPlanner, resetPreferences]);

  const email = user?.email || 'No email address';
  const accents = useMemo(() => getAvatarAccents(colors), [colors]);
  const documentCount = `${notes.filter((note) => note.ownerUid === user?.uid || !note.ownerUid).length}${
    notesHasMore ? '+' : ''
  }`;
  const stats = [
    { key: 'materials', icon: 'document-text-outline', label: 'Materials', value: documentCount },
    {
      key: 'done',
      icon: 'checkmark-done-outline',
      label: 'Sessions done',
      value: String(sessions.filter((session) => session.done).length),
    },
    {
      key: 'streak',
      icon: 'flame-outline',
      label: 'Day streak',
      value: String(getDayStreak(sessions)),
    },
  ];
  const profileDetails = [
    { label: 'Age', value: age ? `${age} years` : '' },
    { label: 'Institution', value: institution },
    { label: 'Field of study', value: fieldOfStudy },
    { label: 'Study level', value: studyLevel },
  ].filter((detail) => detail.value);
  const reminderTimeLabel = formatTime12(`${pad2(reminderHour)}:${pad2(reminderMinute)}`);

  const run = useCallback(
    async (action, errorTitle) => {
      try {
        await action();
      } catch (error) {
        showToast({
          tone: 'error',
          title: errorTitle,
          message: error?.message || 'Please try again.',
        });
      }
    },
    [showToast],
  );

  const changeReminder = (enabled) =>
    run(async () => {
      await setDailyReminder(enabled);
      showToast({
        tone: 'success',
        title: enabled ? 'Reminder enabled' : 'Reminder turned off',
        message: enabled
          ? `We’ll remind you to study every day at ${reminderTimeLabel}.`
          : 'Your daily study reminder has been canceled.',
      });
    }, 'Reminder not changed');

  const chooseAvatar = async (source) => {
    setAvatarMenuVisible(false);
    setAvatarSaving(true);
    try {
      const permission =
        source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (permission.status !== 'granted') {
        throw new Error(
          source === 'camera'
            ? 'Allow camera access to take a profile photo.'
            : 'Allow photo access to choose a profile image.',
        );
      }

      const pickerOptions = {
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.5,
        base64: true,
      };
      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync(pickerOptions)
          : await ImagePicker.launchImageLibraryAsync(pickerOptions);
      if (result.canceled) return;

      const asset = result.assets?.[0];
      if (!asset?.base64)
        throw new Error('Could not read that image. Please choose another photo.');
      await setAvatarData(`data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`);
      showToast({
        tone: 'success',
        title: 'Profile photo updated',
        message: 'Your photo is saved for this account on this device.',
      });
    } catch (error) {
      showToast({
        tone: 'error',
        title: 'Could not update photo',
        message: error?.message || 'Try another image.',
      });
    } finally {
      setAvatarSaving(false);
    }
  };

  const removeAvatar = () => {
    setAvatarMenuVisible(false);
    return run(async () => {
      await setAvatarData(null);
      showToast({
        tone: 'success',
        title: 'Profile photo removed',
        message: 'Your initials are shown again.',
      });
    }, 'Could not remove photo');
  };

  const saveProfileDetails = async (draft) => {
    if (profileSaving) return;
    setProfileSaving(true);
    try {
      await setProfileDetails(draft);
      // Keep the account name in step so every screen greets you the same way.
      const name = draft.profileName.trim();
      if (name && name !== user?.displayName) {
        await useAuthStore
          .getState()
          .updateDisplayName(name)
          .catch(() => {});
      }
      setProfileEditorVisible(false);
      showToast({
        tone: 'success',
        title: 'Profile updated',
        message: 'Your personal details are saved.',
      });
    } catch (error) {
      showToast({
        tone: 'error',
        title: 'Profile not saved',
        message: error?.message || 'Check the details and try again.',
      });
    } finally {
      setProfileSaving(false);
    }
  };

  const sendResetEmail = async () => {
    setResetConfirmVisible(false);
    if (!user?.email) return;
    setResetPending(true);
    try {
      await sendPasswordReset(user.email);
      setResetCooling(true);
      coolTimer.current = setTimeout(() => setResetCooling(false), RESET_COOLDOWN_MS);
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
        <ScreenHeader title="Profile & Settings" showBell={false} showAvatar={false} />

        <FadeInView delay={40}>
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
                  {displayName}
                </Text>
                <Text variant="bodySm" color={colors.textMuted} numberOfLines={1}>
                  {email}
                </Text>
              </View>
            </View>

            <View style={[styles.statsRow, { backgroundColor: colors.surfaceAlt }]}>
              {stats.map((stat) => (
                <View key={stat.key} style={styles.stat}>
                  <Ionicons name={stat.icon} size={16} color={colors.primary} />
                  <Text variant="title" color={colors.textHeading}>
                    {stat.value}
                  </Text>
                  <Text variant="labelXs" color={colors.textMuted} numberOfLines={1}>
                    {stat.label}
                  </Text>
                </View>
              ))}
            </View>

            <View style={styles.avatarAccentBlock}>
              <View style={styles.flex}>
                <Text variant="title" color={colors.textHeading}>
                  Avatar color
                </Text>
                <Text variant="labelSm" color={colors.textMuted}>
                  Personalize your initials background
                </Text>
              </View>
              <View style={styles.accentChoices}>
                {Object.entries(accents).map(([key, accent]) => (
                  <Pressable
                    key={key}
                    accessibilityRole="button"
                    accessibilityLabel={`${accent.label} avatar color`}
                    accessibilityState={{ selected: avatarAccent === key }}
                    onPress={() => run(() => setAvatarAccent(key), 'Color not saved')}
                    disabled={!preferencesLoaded || preferencesSaving}
                    style={[
                      styles.accentChoice,
                      { borderColor: avatarAccent === key ? accent.foreground : 'transparent' },
                    ]}
                  >
                    <View style={[styles.accentSwatch, { backgroundColor: accent.foreground }]}>
                      {avatarAccent === key ? (
                        <Ionicons name="checkmark" size={15} color="#FFFFFF" />
                      ) : null}
                    </View>
                  </Pressable>
                ))}
              </View>
            </View>
          </Card>
        </FadeInView>

        <FadeInView delay={90} style={styles.section}>
          <SectionLabel>ACCOUNT</SectionLabel>
          <Card style={styles.groupCard}>
            <View style={styles.personalHeader}>
              <View style={styles.flex}>
                <Text variant="title" color={colors.textHeading}>
                  Personal information
                </Text>
                <Text variant="labelSm" color={colors.textMuted}>
                  Name, age and study details
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Edit personal information"
                onPress={() => setProfileEditorVisible(true)}
                disabled={!preferencesLoaded || profileSaving}
                style={styles.editButton}
              >
                <Ionicons name="create-outline" size={16} color={colors.primary} />
                <Text variant="labelSm" color={colors.primary}>
                  Edit
                </Text>
              </Pressable>
            </View>
            {profileDetails.length ? (
              <View style={styles.personalRows}>
                {profileDetails.map((detail) => (
                  <View key={detail.label} style={styles.personalRow}>
                    <Text variant="labelSm" color={colors.textMuted}>
                      {detail.label}
                    </Text>
                    <Text variant="bodySm" color={colors.textHeading} style={styles.personalValue}>
                      {detail.value}
                    </Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text variant="bodySm" color={colors.textMuted}>
                Add your age, institution, and study details to complete your profile.
              </Text>
            )}
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <Pressable
              accessibilityRole="button"
              onPress={() => setResetConfirmVisible(true)}
              disabled={!user?.email || resetPending || resetCooling}
              style={({ pressed }) => [
                styles.linkRow,
                { opacity: pressed || resetPending || resetCooling ? 0.6 : 1 },
              ]}
            >
              <Ionicons name="key-outline" size={18} color={colors.textMuted} />
              <Text variant="title" color={colors.textHeading} style={styles.flex}>
                Change password
              </Text>
              {resetPending ? (
                <Text variant="labelSm" color={colors.textMuted}>
                  Sending…
                </Text>
              ) : resetCooling ? (
                <Text variant="labelSm" color={colors.success}>
                  Email sent
                </Text>
              ) : (
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              )}
            </Pressable>
          </Card>
        </FadeInView>

        <FadeInView delay={140} style={styles.section}>
          <SectionLabel>PREFERENCES</SectionLabel>
          <Card style={styles.groupCard}>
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
                    : `A notification every day at ${reminderTimeLabel}`}
                </Text>
              </View>
              <Toggle
                value={dailyReminder}
                onValueChange={changeReminder}
                disabled={!preferencesLoaded || preferencesSaving || Platform.OS === 'web'}
                accessibilityLabel="Daily study reminder"
              />
            </View>

            {Platform.OS !== 'web' ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Reminder time, ${reminderTimeLabel}`}
                onPress={() => setPickingTime(true)}
                disabled={!preferencesLoaded || preferencesSaving}
                style={[styles.timeRow, { backgroundColor: colors.surfaceAlt }]}
              >
                <Ionicons name="time-outline" size={18} color={colors.textMuted} />
                <Text variant="title" color={colors.textHeading} style={styles.flex}>
                  Reminder time
                </Text>
                <Text variant="label" color={colors.primary}>
                  {reminderTimeLabel}
                </Text>
              </Pressable>
            ) : null}
            {pickingTime ? (
              <DateTimePicker
                value={new Date(2000, 0, 1, reminderHour, reminderMinute)}
                mode="time"
                is24Hour={false}
                onChange={(event, picked) => {
                  setPickingTime(Platform.OS === 'ios');
                  if (event.type === 'dismissed' || !picked) return;
                  run(
                    () => setReminderTime(picked.getHours(), picked.getMinutes()),
                    'Reminder time not saved',
                  );
                }}
              />
            ) : null}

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
                onChange={(value) => run(() => setSummaryStyle(value), 'Preference not saved')}
                options={[
                  { value: 'concise', label: 'Concise' },
                  { value: 'comprehensive', label: 'Detailed' },
                ]}
              />
            </View>

            <View style={styles.prefBlock}>
              <View style={styles.prefRow}>
                <View style={[styles.prefIcon, { backgroundColor: colors.aiAccentSoft }]}>
                  <Ionicons name="contrast-outline" size={18} color={colors.aiAccent} />
                </View>
                <View style={styles.flex}>
                  <Text variant="title" color={colors.textHeading}>
                    Appearance
                  </Text>
                  <Text variant="labelSm" color={colors.textMuted}>
                    Match your phone, or pick a theme
                  </Text>
                </View>
              </View>
              <SegmentedControl
                value={themeMode}
                onChange={(value) => run(() => setThemeMode(value), 'Theme not saved')}
                options={[
                  { value: 'system', label: 'System' },
                  { value: 'light', label: 'Light' },
                  { value: 'dark', label: 'Dark' },
                ]}
              />
            </View>

            <Text variant="labelXs" color={colors.textMuted}>
              {preferencesSaving
                ? 'Saving…'
                : preferencesLoaded
                  ? 'Preferences are saved on this device.'
                  : 'Loading…'}
            </Text>
          </Card>
        </FadeInView>

        <FadeInView delay={190}>
          <Card style={styles.libraryCard}>
            <View style={[styles.prefIcon, { backgroundColor: colors.aiAccentSoft }]}>
              <Ionicons name="folder-open-outline" size={18} color={colors.aiAccent} />
            </View>
            <View style={styles.flex}>
              <Text variant="title" color={colors.textHeading}>
                Your study library
              </Text>
              <Text variant="labelSm" color={colors.textMuted}>
                {documentCount} {documentCount === '1' ? 'document' : 'documents'} in your library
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
        </FadeInView>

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

      <ConfirmDialog
        visible={resetConfirmVisible}
        icon="key-outline"
        title="Send reset email?"
        message={`We will email a password reset link to ${email}.`}
        confirmLabel="Send email"
        cancelLabel="Cancel"
        onConfirm={sendResetEmail}
        onCancel={() => setResetConfirmVisible(false)}
      />

      <AvatarSheet
        visible={avatarMenuVisible}
        hasPhoto={Boolean(avatarData)}
        onChoose={chooseAvatar}
        onRemove={removeAvatar}
        onClose={() => setAvatarMenuVisible(false)}
      />

      <ProfileEditorModal
        visible={profileEditorVisible}
        initial={{
          profileName: profileName || user?.displayName || '',
          age: age || '',
          institution: institution || '',
          fieldOfStudy: fieldOfStudy || '',
          studyLevel: studyLevel || '',
        }}
        saving={profileSaving}
        disabled={!preferencesLoaded}
        onSave={saveProfileDetails}
        onClose={() => setProfileEditorVisible(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 28, gap: 16 },
  flex: { flex: 1, gap: 2 },
  section: { gap: 8 },
  sectionLabel: { letterSpacing: 0.8, paddingLeft: 4 },
  accountCard: { gap: 16 },
  groupCard: { gap: 16 },
  accountTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  accountInfo: { flex: 1, gap: 3 },
  statsRow: { flexDirection: 'row', borderRadius: 14, paddingVertical: 12 },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  avatarAccentBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  accentChoices: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  accentChoice: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accentSwatch: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  personalHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  editButton: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
  },
  personalRows: { gap: 12 },
  personalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 16,
  },
  personalValue: { flex: 1, textAlign: 'right' },
  divider: { height: StyleSheet.hairlineWidth },
  linkRow: { minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 10 },
  prefRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  prefBlock: { gap: 12 },
  prefIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 14 },
  libraryCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingTop: 2,
  },
});
