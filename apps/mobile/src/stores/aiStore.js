import { create } from 'zustand';

import * as summaryApi from '../services/api/summary';
import { createSummary, listSummaries, deleteSummary } from '../services/firebase/summaries';
import { useAuthStore } from './authStore';

function makeSummaryId() {
  return `sum_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export const useAiStore = create((set, get) => ({
  summary: null,
  style: 'concise',
  lastInput: null,
  status: 'idle', // idle | loading | success | error
  error: null,
  saving: false,
  savedSummaryId: null,
  savedSummaries: [],
  savedStatus: 'idle', // idle | loading | error

  /**
   * Generates a summary for the given study content.
   * @param {{content: string, title?: string, style?: 'concise'|'comprehensive'}} input
   */
  generateSummary: async ({ content, title, style = 'concise' }) => {
    set({
      status: 'loading',
      error: null,
      style,
      lastInput: { content, title, style },
      savedSummaryId: null,
    });
    try {
      const summary = await summaryApi.generateSummary({ content, title, style });
      set({ summary, status: 'success', error: null });
      return summary;
    } catch (error) {
      const message = error?.message || 'Failed to generate summary. Please try again.';
      set({ error: message, status: 'error' });
      throw error;
    }
  },

  /** Saves the current summary to Firestore. */
  saveSummary: async (customTitle) => {
    const { summary, saving } = get();
    if (!summary) {
      throw new Error('No summary to save.');
    }
    if (saving) {
      return null;
    }
    const { user } = useAuthStore.getState();
    const ownerUid = user?.uid;
    if (!ownerUid) {
      throw new Error('You must be signed in to save summaries.');
    }

    const summaryId = makeSummaryId();
    const title = customTitle ?? summary.title ?? 'AI Summary';
    set({ saving: true });

    try {
      const created = await createSummary({ summaryId, ownerUid, title, summary });
      set((state) => ({
        saving: false,
        savedSummaryId: summaryId,
        savedSummaries: [{ id: summaryId, ...created }, ...state.savedSummaries],
      }));
      return { summaryId, title };
    } catch (error) {
      set({ saving: false });
      throw new Error(error?.message || 'Failed to save summary.');
    }
  },

  /** Loads the signed-in user's saved summaries from Firestore. */
  loadSummaries: async (ownerUid) => {
    if (!ownerUid) {
      set({ savedSummaries: [], savedStatus: 'idle' });
      return [];
    }
    set({ savedStatus: 'loading' });
    try {
      const { summaries } = await listSummaries(ownerUid);
      set({ savedSummaries: summaries, savedStatus: 'idle' });
      return summaries;
    } catch (_error) {
      set({ savedStatus: 'error' });
      return [];
    }
  },

  /** Opens a previously saved summary in the viewer. */
  selectSavedSummary: (item) => {
    if (!item?.summaryData) {
      return;
    }
    set({
      summary: item.summaryData,
      status: 'success',
      error: null,
      savedSummaryId: item.id ?? item.summaryId ?? null,
    });
  },

  /** Deletes a saved summary from Firestore and updates local state. */
  deleteSavedSummary: async (summaryId) => {
    const previous = get().savedSummaries;
    set({ savedSummaries: previous.filter((s) => (s.id ?? s.summaryId) !== summaryId) });
    try {
      await deleteSummary(summaryId);
    } catch (error) {
      set({ savedSummaries: previous });
      throw new Error(error?.message || 'Failed to delete summary.');
    }
  },

  /** Clears the current summary and error state. */
  clear: () => set({ summary: null, status: 'idle', error: null, savedSummaryId: null }),

  /** Clears every AI-related value for the signed-out user. */
  reset: () =>
    set({
      summary: null,
      style: 'concise',
      lastInput: null,
      status: 'idle',
      error: null,
      saving: false,
      savedSummaryId: null,
      savedSummaries: [],
      savedStatus: 'idle',
    }),

  /** Retries the last generation if there was an error. */
  retry: async () => {
    const { lastInput, generateSummary } = get();
    if (!lastInput) {
      set({ error: null, status: 'idle' });
      return null;
    }
    return generateSummary(lastInput);
  },
}));

export default useAiStore;
