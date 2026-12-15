import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { disableStudyReminder, enableStudyReminder } from '../services/notifications/studyReminder';

const AVATAR_ACCENTS = ['primary', 'violet', 'cyan', 'green'];
const defaults = {
  dailyReminder: false,
  reminderHour: 18,
  reminderMinute: 0,
  summaryStyle: 'concise',
  reminderId: null,
  avatarData: null,
  avatarAccent: 'primary',
  profileName: '',
  age: '',
  institution: '',
  fieldOfStudy: '',
  studyLevel: '',
};
const keyFor = (uid) => `studygenius-profile-settings/${uid}`;
// The photo is a large base64 string. Keeping it in its own key stops it from
// bloating (and, on Android, possibly breaking) the small settings row.
const avatarKeyFor = (uid) => `studygenius-profile-avatar/${uid}`;
let loadInFlight = { ownerUid: null, promise: null };

function savedSettings(state) {
  return {
    dailyReminder: state.dailyReminder,
    summaryStyle: state.summaryStyle,
    reminderId: state.reminderId,
    reminderHour: state.reminderHour,
    reminderMinute: state.reminderMinute,
    avatarAccent: state.avatarAccent,
    profileName: state.profileName,
    age: state.age,
    institution: state.institution,
    fieldOfStudy: state.fieldOfStudy,
    studyLevel: state.studyLevel,
  };
}

export const useProfileSettingsStore = create((set, get) => ({
  ownerUid: null,
  ...defaults,
  loaded: false,
  saving: false,

  load: (ownerUid) => {
    if (!ownerUid) {
      set({ ownerUid: null, ...defaults, loaded: false });
      return Promise.resolve();
    }
    if (get().ownerUid === ownerUid && get().loaded) return Promise.resolve();
    // Every avatar on screen calls load; share one read instead of racing.
    if (loadInFlight.ownerUid === ownerUid && loadInFlight.promise) return loadInFlight.promise;

    set({ ownerUid, ...defaults, loaded: false });
    const promise = (async () => {
      try {
        const [raw, avatarRaw] = await Promise.all([
          AsyncStorage.getItem(keyFor(ownerUid)),
          AsyncStorage.getItem(avatarKeyFor(ownerUid)),
        ]);
        const saved = raw ? JSON.parse(raw) : {};
        // Older versions kept the photo inside the settings row.
        const avatar = avatarRaw ?? (typeof saved.avatarData === 'string' ? saved.avatarData : null);
        if (get().ownerUid !== ownerUid) return;
        set({
          ownerUid,
          dailyReminder: Boolean(saved.dailyReminder),
          reminderHour: Number.isInteger(saved.reminderHour) ? saved.reminderHour : 18,
          reminderMinute: Number.isInteger(saved.reminderMinute) ? saved.reminderMinute : 0,
          summaryStyle: saved.summaryStyle === 'comprehensive' ? 'comprehensive' : 'concise',
          reminderId: saved.reminderId ?? null,
          avatarData: avatar,
          avatarAccent: AVATAR_ACCENTS.includes(saved.avatarAccent) ? saved.avatarAccent : 'primary',
          profileName: typeof saved.profileName === 'string' ? saved.profileName : '',
          age: saved.age == null ? '' : String(saved.age),
          institution: typeof saved.institution === 'string' ? saved.institution : '',
          fieldOfStudy: typeof saved.fieldOfStudy === 'string' ? saved.fieldOfStudy : '',
          studyLevel: typeof saved.studyLevel === 'string' ? saved.studyLevel : '',
          loaded: true,
        });
        // Sign-out cancels the device reminders; bring the daily one back.
        if (saved.dailyReminder) {
          enableStudyReminder(ownerUid, {
            hour: Number.isInteger(saved.reminderHour) ? saved.reminderHour : 18,
            minute: Number.isInteger(saved.reminderMinute) ? saved.reminderMinute : 0,
          })
            .then(async (id) => {
              if (id === saved.reminderId || get().ownerUid !== ownerUid) return;
              set({ reminderId: id });
              await AsyncStorage.setItem(keyFor(ownerUid), JSON.stringify(savedSettings({ ...get(), reminderId: id })));
            })
            .catch(() => {});
        }
      } catch (_error) {
        if (get().ownerUid === ownerUid) set({ ownerUid, ...defaults, loaded: true });
      } finally {
        loadInFlight = { ownerUid: null, promise: null };
      }
    })();
    loadInFlight = { ownerUid, promise };
    return promise;
  },

  setSummaryStyle: async (summaryStyle) => {
    const { ownerUid } = get();
    if (!ownerUid) throw new Error('Sign in to save your study preferences.');
    if (summaryStyle !== 'concise' && summaryStyle !== 'comprehensive') {
      throw new Error('Choose a valid summary style.');
    }
    const current = get();
    const next = savedSettings({ ...current, summaryStyle });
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
      scheduledId = enabled
        ? await enableStudyReminder(ownerUid, { hour: current.reminderHour, minute: current.reminderMinute })
        : null;
      const next = {
        ...savedSettings(get()),
        dailyReminder: enabled,
        reminderId: scheduledId,
      };
      await AsyncStorage.setItem(keyFor(ownerUid), JSON.stringify(next));
      if (!enabled) await disableStudyReminder(reminderId, ownerUid);
      set({ ...next });
    } catch (error) {
      if (scheduledId) await disableStudyReminder(scheduledId, ownerUid).catch(() => {});
      if (current.dailyReminder && !enabled) {
        try {
          const restoredId = await enableStudyReminder(ownerUid, {
            hour: current.reminderHour,
            minute: current.reminderMinute,
          });
          const restored = savedSettings({ ...current, reminderId: restoredId });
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

  setAvatarData: async (avatarData) => {
    const { ownerUid } = get();
    if (!ownerUid) throw new Error('Sign in to customize your profile.');
    if (
      avatarData !== null &&
      (typeof avatarData !== 'string' || !avatarData.startsWith('data:image/') || avatarData.length > 1_500_000)
    ) {
      throw new Error('Choose a smaller image in JPG, PNG, or WebP format.');
    }
    set({ saving: true });
    try {
      if (avatarData === null) await AsyncStorage.removeItem(avatarKeyFor(ownerUid));
      else await AsyncStorage.setItem(avatarKeyFor(ownerUid), avatarData);
      set({ avatarData });
    } finally {
      set({ saving: false });
    }
  },

  setAvatarAccent: async (avatarAccent) => {
    const { ownerUid } = get();
    if (!ownerUid) throw new Error('Sign in to customize your profile.');
    if (!AVATAR_ACCENTS.includes(avatarAccent)) {
      throw new Error('Choose one of the available profile colors.');
    }
    const current = get();
    const next = savedSettings({ ...current, avatarAccent });
    set({ saving: true });
    try {
      await AsyncStorage.setItem(keyFor(ownerUid), JSON.stringify(next));
      set({ avatarAccent });
    } finally {
      set({ saving: false });
    }
  },

  setProfileDetails: async (details) => {
    const { ownerUid } = get();
    if (!ownerUid) throw new Error('Sign in to edit your profile.');

    const nextDetails = {
      profileName: String(details?.profileName ?? '').trim(),
      age: String(details?.age ?? '').trim(),
      institution: String(details?.institution ?? '').trim(),
      fieldOfStudy: String(details?.fieldOfStudy ?? '').trim(),
      studyLevel: String(details?.studyLevel ?? '').trim(),
    };
    if (nextDetails.profileName.length > 80) throw new Error('Name must be 80 characters or fewer.');
    if (nextDetails.age && (!/^\d{1,3}$/.test(nextDetails.age) || Number(nextDetails.age) < 1 || Number(nextDetails.age) > 120)) {
      throw new Error('Age must be a whole number between 1 and 120.');
    }
    if (nextDetails.institution.length > 100 || nextDetails.fieldOfStudy.length > 100 || nextDetails.studyLevel.length > 60) {
      throw new Error('Keep profile details within the character limits.');
    }

    const next = { ...savedSettings(get()), ...nextDetails };
    set({ saving: true });
    try {
      await AsyncStorage.setItem(keyFor(ownerUid), JSON.stringify(next));
      set(nextDetails);
    } finally {
      set({ saving: false });
    }
  },

  setReminderTime: async (hour, minute) => {
    const { ownerUid, reminderId, dailyReminder } = get();
    if (!ownerUid) throw new Error('Sign in to save your study preferences.');
    if (!Number.isInteger(hour) || hour < 0 || hour > 23 || !Number.isInteger(minute) || minute < 0 || minute > 59) {
      throw new Error('Choose a valid reminder time.');
    }
    set({ saving: true });
    try {
      // Reschedule first so a refused permission leaves the old time in place.
      const nextId = dailyReminder ? await enableStudyReminder(ownerUid, { hour, minute }) : reminderId;
      const next = {
        ...savedSettings(get()),
        reminderHour: hour,
        reminderMinute: minute,
        reminderId: nextId,
      };
      await AsyncStorage.setItem(keyFor(ownerUid), JSON.stringify(next));
      set({ reminderHour: hour, reminderMinute: minute, reminderId: nextId });
    } finally {
      set({ saving: false });
    }
  },

  reset: () => set({ ownerUid: null, ...defaults, loaded: false, saving: false }),
}));

export default useProfileSettingsStore;
