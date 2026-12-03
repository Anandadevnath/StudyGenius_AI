import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { disableStudyReminder, enableStudyReminder } from '../services/notifications/studyReminder';

const defaults = { dailyReminder: false, summaryStyle: 'concise', reminderId: null };
const keyFor = (uid) => `studygenius-profile-settings/${uid}`;

export const useProfileSettingsStore = create((set, get) => ({
  ownerUid: null,
  ...defaults,
  loaded: false,
  saving: false,

  load: async (ownerUid) => {
    if (!ownerUid) {
      set({ ownerUid: null, ...defaults, loaded: false });
      return;
    }
    if (get().ownerUid === ownerUid && get().loaded) return;

    set({ ownerUid, ...defaults, loaded: false });
    try {
      const raw = await AsyncStorage.getItem(keyFor(ownerUid));
      const saved = raw ? JSON.parse(raw) : {};
      set({
        ownerUid,
        dailyReminder: Boolean(saved.dailyReminder),
        summaryStyle: saved.summaryStyle === 'comprehensive' ? 'comprehensive' : 'concise',
        reminderId: saved.reminderId ?? null,
        loaded: true,
      });
    } catch (_error) {
      set({ ownerUid, ...defaults, loaded: true });
    }
  },

  setSummaryStyle: async (summaryStyle) => {
    const { ownerUid } = get();
    if (!ownerUid) throw new Error('Sign in to save your study preferences.');
    if (summaryStyle !== 'concise' && summaryStyle !== 'comprehensive') {
      throw new Error('Choose a valid summary style.');
    }
    const current = get();
    const next = {
      dailyReminder: current.dailyReminder,
      summaryStyle,
      reminderId: current.reminderId,
    };
    set({ saving: true });
    try {
      await AsyncStorage.setItem(keyFor(ownerUid), JSON.stringify(next));
      set({ summaryStyle });
    } finally {
      set({ saving: false });
    }
  },

  setDailyReminder: async (enabled) => {
    const { ownerUid, reminderId } = get();
    if (!ownerUid) throw new Error('Sign in to save your study preferences.');

    const current = get();
    let scheduledId = null;
    set({ saving: true });
    try {
      scheduledId = enabled ? await enableStudyReminder(ownerUid) : null;
      const next = {
        dailyReminder: enabled,
        summaryStyle: get().summaryStyle,
        reminderId: scheduledId,
      };
      await AsyncStorage.setItem(keyFor(ownerUid), JSON.stringify(next));
      if (!enabled) await disableStudyReminder(reminderId, ownerUid);
      set({ ...next });
    } catch (error) {
      if (scheduledId) await disableStudyReminder(scheduledId, ownerUid).catch(() => {});
      if (current.dailyReminder && !enabled) {
        try {
          const restoredId = await enableStudyReminder(ownerUid);
          const restored = { ...current, reminderId: restoredId };
          await AsyncStorage.setItem(keyFor(ownerUid), JSON.stringify(restored));
          set({ dailyReminder: true, reminderId: restoredId });
        } catch (_restoreError) {
          set({ dailyReminder: false, reminderId: null });
        }
      }
      throw error;
    } finally {
      set({ saving: false });
    }
  },

  reset: () => set({ ownerUid: null, ...defaults, loaded: false, saving: false }),
}));

export default useProfileSettingsStore;
