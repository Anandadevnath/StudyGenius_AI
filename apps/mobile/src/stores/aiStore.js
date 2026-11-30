import { create } from 'zustand';

import * as summaryApi from '../services/api/summary';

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

  /** Clears the current summary and error state. */
  clear: () => set({ summary: null, status: 'idle', error: null }),

  /** Retries the last generation if there was an error. */
  retry: async () => {
    // This would need the last input params stored; for now just clear error
    set({ error: null });
  },
}));

export default useAiStore;