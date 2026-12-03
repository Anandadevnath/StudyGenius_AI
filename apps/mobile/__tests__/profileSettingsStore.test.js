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
});
