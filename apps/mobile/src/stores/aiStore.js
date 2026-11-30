import { create } from 'zustand';

import * as summaryApi from '../services/api/summary';
import { createSummary } from '../services/firebase/summaries';
import { useAuthStore } from './authStore';

function makeSummaryId() {
  return `sum_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export const useAiStore = create((set, get) => ({
  summary: null,
  status: 'idle', // idle | loading | success | error
  error: null,

  /**
   * Generates a summary for the given study content.
   * @param {{content: string, title?: string, style?: 'concise'|'comprehensive'}} input
   */
  generateSummary: async ({ content, title, style }) => {
    set({ status: 'loading', error: null });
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
    const { summary } = get();
    if (!summary) {
      throw new Error('No summary to save.');
    }
    const { user } = useAuthStore.getState();
    const ownerUid = user?.uid;
    if (!ownerUid) {
      throw new Error('You must be signed in to save summaries.');
    }

    const summaryId = makeSummaryId();
    const title = customTitle ?? summary.title ?? summary.synth?.title ?? 'AI Summary';

    try {
      await createSummary({ summaryId, ownerUid, title, summary });
      return { summaryId, title };
    } catch (error) {
      throw new Error(error?.message || 'Failed to save summary.');
    }
  },

  /** Clears the current summary and error state. */
  clear: () => set({ summary: null, status: 'idle', error: null }),

  /** Retries the last generation if there was an error. */
  retry: async () => {
    // This would need the last input params stored; for now just clear error
    set({ error: null });
  },
}));

export default useAiStore;