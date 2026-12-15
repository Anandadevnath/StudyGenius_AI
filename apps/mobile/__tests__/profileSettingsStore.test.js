import AsyncStorage from '@react-native-async-storage/async-storage';

import { useProfileSettingsStore } from '../src/stores/profileSettingsStore';

jest.mock('@react-native-async-storage/async-storage', () => {
  const mock = require('@react-native-async-storage/async-storage/jest/async-storage-mock');
  return { __esModule: true, ...mock, default: mock };
});

jest.mock('../src/services/notifications/studyReminder', () => ({
  enableStudyReminder: jest.fn().mockResolvedValue('reminder-1'),
  disableStudyReminder: jest.fn().mockResolvedValue(),
}));

describe('profileSettingsStore', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    useProfileSettingsStore.getState().reset();
  });

  it('persists summary style for the signed-in account', async () => {
    await useProfileSettingsStore.getState().load('user-1');
    await useProfileSettingsStore.getState().setSummaryStyle('comprehensive');

    useProfileSettingsStore.getState().reset();
    await useProfileSettingsStore.getState().load('user-1');

    expect(useProfileSettingsStore.getState().summaryStyle).toBe('comprehensive');
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      'studygenius-profile-settings/user-1',
      expect.stringContaining('comprehensive'),
    );
  });

  it('keeps preferences isolated between accounts', async () => {
    await useProfileSettingsStore.getState().load('user-1');
    await useProfileSettingsStore.getState().setSummaryStyle('comprehensive');
    useProfileSettingsStore.getState().reset();
    await useProfileSettingsStore.getState().load('user-2');

    expect(useProfileSettingsStore.getState().summaryStyle).toBe('concise');
  });

  it('persists a profile photo and accent color per account', async () => {
    await useProfileSettingsStore.getState().load('user-1');
    await useProfileSettingsStore.getState().setAvatarData('data:image/jpeg;base64,photo');
    await useProfileSettingsStore.getState().setAvatarAccent('violet');
    await useProfileSettingsStore.getState().setSummaryStyle('comprehensive');

    useProfileSettingsStore.getState().reset();
    await useProfileSettingsStore.getState().load('user-1');

    expect(useProfileSettingsStore.getState()).toMatchObject({
      avatarData: 'data:image/jpeg;base64,photo',
      avatarAccent: 'violet',
      summaryStyle: 'comprehensive',
    });
  });

  it('persists personal profile details without overwriting other preferences', async () => {
    await useProfileSettingsStore.getState().load('user-1');
    await useProfileSettingsStore.getState().setAvatarAccent('cyan');
    await useProfileSettingsStore.getState().setSummaryStyle('comprehensive');
    await useProfileSettingsStore.getState().setProfileDetails({
      profileName: '  Alex Student  ',
      age: '21',
      institution: 'North University',
      fieldOfStudy: 'Computer Science',
      studyLevel: '2nd year',
    });

    useProfileSettingsStore.getState().reset();
    await useProfileSettingsStore.getState().load('user-1');

    expect(useProfileSettingsStore.getState()).toMatchObject({
      profileName: 'Alex Student',
      age: '21',
      institution: 'North University',
      fieldOfStudy: 'Computer Science',
      studyLevel: '2nd year',
      avatarAccent: 'cyan',
      summaryStyle: 'comprehensive',
    });
  });

  it('validates profile age and text lengths', async () => {
    await useProfileSettingsStore.getState().load('user-1');

    await expect(useProfileSettingsStore.getState().setProfileDetails({ age: '0' }))
      .rejects.toThrow(/between 1 and 120/);
    await expect(useProfileSettingsStore.getState().setProfileDetails({ age: '18.5' }))
      .rejects.toThrow(/between 1 and 120/);
    await expect(useProfileSettingsStore.getState().setProfileDetails({ profileName: 'A'.repeat(81) }))
      .rejects.toThrow(/80 characters or fewer/);
  });

  it('rejects oversized or non-image profile data and unknown accent colors', async () => {
    await useProfileSettingsStore.getState().load('user-1');

    await expect(useProfileSettingsStore.getState().setAvatarData('not-an-image'))
      .rejects.toThrow(/smaller image/);
    await expect(useProfileSettingsStore.getState().setAvatarAccent('orange'))
      .rejects.toThrow(/available profile colors/);
  });

  it('keeps the photo in its own storage key, not the settings row', async () => {
    await useProfileSettingsStore.getState().load('user-1');
    await useProfileSettingsStore.getState().setAvatarData('data:image/jpeg;base64,photo');

    expect(await AsyncStorage.getItem('studygenius-profile-avatar/user-1')).toBe(
      'data:image/jpeg;base64,photo',
    );
    await useProfileSettingsStore.getState().setSummaryStyle('comprehensive');
    expect(await AsyncStorage.getItem('studygenius-profile-settings/user-1')).not.toContain('base64');
  });

  it('saves the theme mode and reminder time per account', async () => {
    await useProfileSettingsStore.getState().load('user-1');
    await useProfileSettingsStore.getState().setThemeMode('dark');
    await useProfileSettingsStore.getState().setReminderTime(7, 30);

    useProfileSettingsStore.getState().reset();
    await useProfileSettingsStore.getState().load('user-1');

    expect(useProfileSettingsStore.getState()).toMatchObject({
      themeMode: 'dark',
      reminderHour: 7,
      reminderMinute: 30,
    });
    await expect(useProfileSettingsStore.getState().setThemeMode('neon')).rejects.toThrow(/Light, Dark/);
    await expect(useProfileSettingsStore.getState().setReminderTime(25, 0)).rejects.toThrow(/valid reminder/);
  });
});
