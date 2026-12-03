import { create } from 'zustand';

import * as authService from '../services/firebase/auth';
import { createUserProfile, updateUserProfile } from '../services/firebase/users';

let unsubscribeAuthListener = null;

export const useAuthStore = create((set, get) => ({
  user: null,
  status: 'initializing',
  error: null,
  actionPending: false,

  /** Subscribes to auth state changes; keeps only one listener. */
  bootstrap: () => {
    if (unsubscribeAuthListener) {
      return unsubscribeAuthListener;
    }

    try {
      unsubscribeAuthListener = authService.subscribeToAuthChanges((user) => {
        set({
          user,
          status: user ? 'signedIn' : 'signedOut',
          error: null,
        });
      });
    } catch (error) {
      // Firebase is not configured (e.g. web preview without .env). Fall back
      // to signed-out so the UI still renders instead of crashing.
      set({ status: 'signedOut', error: error.message });
    }

    return unsubscribeAuthListener;
  },

  teardown: () => {
    if (unsubscribeAuthListener) {
      unsubscribeAuthListener();
      unsubscribeAuthListener = null;
    }
  },

  register: async ({ email, password, displayName }) => {
    set({ actionPending: true, error: null });
    try {
      const user = await authService.register({ email, password, displayName });
      // Create the Firestore profile. A profile failure must not block sign-in,
      // but it is surfaced so it can be retried from the profile screen.
      try {
        await createUserProfile({
          uid: user.uid,
          email: user.email,
          displayName: user.displayName ?? displayName ?? '',
        });
      } catch (_profileError) {
        set({ error: 'Signed in, but your profile could not be saved.' });
      }
      set({ user, status: 'signedIn', actionPending: false });
      return user;
    } catch (error) {
      set({ error: error.message, actionPending: false });
      throw error;
    }
  },

  login: async ({ email, password }) => {
    set({ actionPending: true, error: null });
    try {
      const user = await authService.login({ email, password });
      set({ user, status: 'signedIn', actionPending: false });
      return user;
    } catch (error) {
      set({ error: error.message, actionPending: false });
      throw error;
    }
  },

  logout: async () => {
    set({ actionPending: true, error: null });
    try {
      await authService.logout();
      set({ user: null, status: 'signedOut', actionPending: false });
    } catch (error) {
      set({ error: error.message, actionPending: false });
      throw error;
    }
  },

  updateDisplayName: async (displayName) => {
    const current = get().user;
    if (!current?.uid) throw new Error('Sign in to edit your profile.');
    const name = displayName.trim();
    if (!name) throw new Error('Enter a name for your profile.');

    set({ actionPending: true, error: null });
    try {
      const user = await authService.updateDisplayName(name);
      set({ user, actionPending: false });

      let profileSynced = true;
      try {
        await updateUserProfile(current.uid, {
          uid: current.uid,
          email: user.email ?? '',
          displayName: name,
        });
      } catch (_error) {
        profileSynced = false;
      }
      return { user, profileSynced };
    } catch (error) {
      set({ error: error.message, actionPending: false });
      throw error;
    }
  },

  clearError: () => set({ error: null }),

  /** @returns {Promise<string|null>} */
  getIdToken: () => (get().user ? authService.getIdToken() : Promise.resolve(null)),
}));

export default useAuthStore;
