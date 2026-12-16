import { create } from 'zustand';

import * as summaryApi from '../services/api/summary';
import { createSummary, listSummaries, deleteSummary } from '../services/firebase/summaries';
import {
  addSummaryDeletion,
  getSummaryDeletions,
  removeSummaryDeletion,
} from '../services/database/cache';
import { useAuthStore } from './authStore';
import { readDeletionIds } from '../utils/deletionIntents';

function makeSummaryId() {
  return `sum_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function summaryKey(item) {
  return item?.id ?? item?.summaryId ?? null;
}

const deletedSummaryIds = new Set();

async function hydrateDeletionIntents(ownerUid) {
  const ids = await readDeletionIds(getSummaryDeletions, ownerUid);
  for (const summaryId of ids) {
    deletedSummaryIds.add(summaryId);
  }
  return ids;
}

async function reconcileDeletions(ownerUid, remoteSummaries, hasMore) {
  const remoteIds = new Set(remoteSummaries.map(summaryKey));
  const ids = await readDeletionIds(getSummaryDeletions, ownerUid);

  for (const summaryId of ids) {
    try {
      if (remoteIds.has(summaryId)) {
        await deleteSummary(summaryId);
        await removeSummaryDeletion(ownerUid, summaryId);
        deletedSummaryIds.delete(summaryId);
      } else if (!hasMore) {
        await removeSummaryDeletion(ownerUid, summaryId);
        deletedSummaryIds.delete(summaryId);
      }
    } catch (_error) {}
  }
}

let activeRequest = 0;

export const useAiStore = create((set, get) => ({
  summary: null,
  style: 'concise',
  lastInput: null,
  status: 'idle',
  error: null,
  saving: false,
  savedSummaryId: null,
  savedSummaries: [],
  savedStatus: 'idle',

  generateSummary: async ({ content, files, title, style = 'concise' }) => {
    const requestId = ++activeRequest;
    set({
      status: 'loading',
      error: null,
      style,
      lastInput: { content, files, title, style },
      savedSummaryId: null,
    });
    try {
      const summary = await summaryApi.generateSummary({ content, files, title, style });
      if (requestId !== activeRequest) return null;
      set({ summary, status: 'success', error: null });
      return summary;
    } catch (error) {
      if (requestId !== activeRequest) return null;
      const message = error?.message || 'Failed to generate summary. Please try again.';
      set({ error: message, status: 'error' });
      throw error;
    }
  },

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

  loadSummaries: async (ownerUid) => {
    if (!ownerUid) {
      set({ savedSummaries: [], savedStatus: 'idle' });
      return [];
    }
    set({ savedStatus: 'loading' });
    try {
      await hydrateDeletionIntents(ownerUid);
      const { summaries, cursor } = await listSummaries(ownerUid);
      const visible = summaries.filter((item) => !deletedSummaryIds.has(summaryKey(item)));
      set({ savedSummaries: visible, savedStatus: 'idle' });
      reconcileDeletions(ownerUid, summaries, Boolean(cursor)).catch(() => {});
      return visible;
    } catch (_error) {
      set({ savedStatus: 'error' });
      return [];
    }
  },

  selectSavedSummary: (item) => {
    if (!item?.summaryData) {
      return;
    }
    set({
      summary: item.summaryData,
      style: null,
      status: 'success',
      error: null,
      savedSummaryId: item.id ?? item.summaryId ?? null,
    });
  },

  deleteSavedSummary: async (summaryId) => {
    const previous = get().savedSummaries;
    const target = previous.find((item) => summaryKey(item) === summaryId);
    const key = summaryKey(target) ?? summaryId;

    deletedSummaryIds.add(key);
    set({ savedSummaries: previous.filter((item) => summaryKey(item) !== key) });

    const ownerUid = useAuthStore.getState().user?.uid;
    if (ownerUid) {
      try {
        await addSummaryDeletion(ownerUid, key);
      } catch (_error) {}
    }

    try {
      await deleteSummary(summaryId);
    } catch (_error) {}
  },

  clear: () => {
    activeRequest += 1;
    set({ summary: null, style: 'concise', status: 'idle', error: null, savedSummaryId: null });
  },

  reset: () => {
    activeRequest += 1;
    deletedSummaryIds.clear();
    return set({
      summary: null,
      style: 'concise',
      lastInput: null,
      status: 'idle',
      error: null,
      saving: false,
      savedSummaryId: null,
      savedSummaries: [],
      savedStatus: 'idle',
    });
  },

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
