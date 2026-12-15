import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

const keyFor = (uid) => `studygenius-bookmarks/${uid}`;

/** Per-device bookmarks (note ids) for the signed-in user. */
export const useBookmarksStore = create((set, get) => ({
  ownerUid: null,
  ids: [],

  load: async (ownerUid) => {
    if (!ownerUid) {
      set({ ownerUid: null, ids: [] });
      return;
    }
    set({ ownerUid, ids: [] });
    try {
      const raw = await AsyncStorage.getItem(keyFor(ownerUid));
      const ids = raw ? JSON.parse(raw) : [];
      if (get().ownerUid === ownerUid && Array.isArray(ids)) set({ ids });
    } catch (_error) {
      // Bookmarks are best-effort; start empty if storage is unreadable.
    }
  },

  toggle: async (noteId) => {
    const { ownerUid, ids } = get();
    if (!ownerUid) return;
    const next = ids.includes(noteId) ? ids.filter((id) => id !== noteId) : [...ids, noteId];
    set({ ids: next });
    try {
      await AsyncStorage.setItem(keyFor(ownerUid), JSON.stringify(next));
    } catch (_error) {
      // Keep the in-memory change for this session.
    }
  },
}));

export default useBookmarksStore;
