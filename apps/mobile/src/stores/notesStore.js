import { create } from 'zustand';

import { uploadNoteFile, deleteNoteFile } from '../services/firebase/storage';
import { createNote, listNotes, getNote, deleteNote, updateNote } from '../services/firebase/notes';
import {
  cacheNotes,
  getCachedNotes,
  addPendingUpload,
  addNoteDeletion,
  getNoteDeletions,
  removeNoteDeletion,
  getPendingUploads,
  removePendingUpload,
  clearUserCache,
} from '../services/database/cache';
import { toTimestampMillis } from '../utils/datetime';
import { readDeletionIds } from '../utils/deletionIntents';
import { fileNameForTitle } from '../services/firebase/fileValidation';

function makeNoteId() {
  return `note_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function noteKey(note) {
  return note?.noteId ?? note?.id;
}

function safeCache(ownerUid, notes) {
  try {
    Promise.resolve(cacheNotes(ownerUid, notes)).catch(() => {});
  } catch (_error) {}
}

function belongsTo(note, ownerUid) {
  return !note?.ownerUid || note.ownerUid === ownerUid;
}

const deletedNoteIds = new Set();

const editedNoteTitles = new Map();

async function hydrateDeletionIntents(ownerUid) {
  const ids = await readDeletionIds(getNoteDeletions, ownerUid);
  for (const noteId of ids) {
    deletedNoteIds.add(noteId);
  }
  return ids;
}

async function reconcileDeletions(ownerUid, remoteNotes, hasMore) {
  const remoteIds = new Set(remoteNotes.map(noteKey));
  const ids = await readDeletionIds(getNoteDeletions, ownerUid);

  for (const noteId of ids) {
    try {
      if (remoteIds.has(noteId)) {
        await deleteNote(noteId);
        await removeNoteDeletion(ownerUid, noteId);
        deletedNoteIds.delete(noteId);
      } else if (!hasMore) {
        await removeNoteDeletion(ownerUid, noteId);
        deletedNoteIds.delete(noteId);
      }
    } catch (_error) {}
  }
}

function mergePending(remoteNotes, localNotes, since = 0) {
  const localByKey = new Map(localNotes.map((note) => [noteKey(note), note]));
  const remoteKeys = new Set(remoteNotes.map(noteKey));
  const pending = localNotes.filter((note) => {
    const key = noteKey(note);
    if (remoteKeys.has(key) || deletedNoteIds.has(key)) return false;
    if (note.pendingSync) return true;
    return since > 0 && toTimestampMillis(note.createdAt) >= since;
  });
  const remote = remoteNotes
    .filter((note) => !deletedNoteIds.has(noteKey(note)))
    .map((note) => {
      const local = localByKey.get(noteKey(note));
      const editedAt = editedNoteTitles.get(noteKey(note));
      if (local?.pendingSync) {
        return { ...note, ...local };
      }
      if (local && editedAt != null) {
        return { ...note, title: local.title };
      }
      return note;
    });
  return [...pending, ...remote];
}

function mergeUnique(baseNotes, extraNotes) {
  const keys = new Set(baseNotes.map(noteKey));
  return [
    ...baseNotes,
    ...extraNotes.filter((note) => !keys.has(noteKey(note)) && !deletedNoteIds.has(noteKey(note))),
  ];
}

async function syncPendingNotes(ownerUid, set, get) {
  const pending = get().notes.filter((note) => note.pendingSync && belongsTo(note, ownerUid));
  for (const note of pending) {
    try {
      await createNote({
        noteId: noteKey(note),
        ownerUid,
        title: note.title,
        storagePath: note.filePath,
        fileType: note.fileType,
        size: note.size,
        downloadUrl: note.downloadUrl,
      });
      set((state) => ({
        notes: state.notes.map((item) =>
          noteKey(item) === noteKey(note) ? { ...item, pendingSync: false } : item,
        ),
      }));
      editedNoteTitles.set(noteKey(note), Date.now());
    } catch (_error) {}
  }
  safeCache(ownerUid, get().notes);
}

async function resumePendingUploads(ownerUid, set, get) {
  let drafts = [];
  try {
    drafts = (await Promise.resolve(getPendingUploads(ownerUid))) ?? [];
  } catch (_error) {
    return;
  }

  for (const draft of drafts) {
    if (!draft?.noteId || !draft?.localUri) continue;
    try {
      const { storagePath, downloadUrl } = await uploadNoteFile({
        file: {
          uri: draft.localUri,
          name: fileNameForTitle(draft.title, draft) || 'upload',
          mimeType: draft.mimeType,
          size: draft.size,
        },
        ownerUid,
        noteId: draft.noteId,
      });
      await createNote({
        noteId: draft.noteId,
        ownerUid,
        title: draft.title,
        storagePath,
        fileType: draft.mimeType,
        size: draft.size,
        downloadUrl,
      });
      await removePendingUpload(draft.noteId);
      set((state) => {
        const uploaded = {
          id: draft.noteId,
          noteId: draft.noteId,
          ownerUid,
          title: draft.title ?? 'Untitled',
          filePath: storagePath,
          downloadUrl,
          fileType: draft.mimeType,
          size: draft.size,
          status: 'ready',
          createdAt: draft.createdAt ?? new Date().toISOString(),
          pendingSync: false,
        };
        const exists = state.notes.some((note) => noteKey(note) === draft.noteId);
        return {
          notes: exists
            ? state.notes.map((note) =>
                noteKey(note) === draft.noteId ? { ...note, ...uploaded } : note,
              )
            : [uploaded, ...state.notes],
        };
      });
    } catch (_error) {}
  }
  safeCache(ownerUid, get().notes);
}

let loadRequestId = 0;

const LOAD_TIMEOUT_MS = 8000;

function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('timeout')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export const useNotesStore = create((set, get) => ({
  notes: [],
  status: 'idle',
  error: null,
  uploadProgress: 0,
  loadStatus: 'idle',
  loadError: null,
  cursor: null,
  hasMore: false,

  load: async (ownerUid) => {
    if (!ownerUid) {
      set({ notes: [], loadStatus: 'idle', loadError: null });
      return;
    }

    const requestId = ++loadRequestId;
    const startedAt = Date.now();
    set({ loadStatus: 'loading', loadError: null });

    try {
      await hydrateDeletionIntents(ownerUid);
      if (requestId !== loadRequestId) return;

      const cached = await Promise.resolve(getCachedNotes(ownerUid)).catch(() => []);
      if (requestId !== loadRequestId) return;

      if (cached.length > 0) {
        set((state) => ({
          notes: mergePending(
            cached,
            state.notes.filter((note) => belongsTo(note, ownerUid)),
            startedAt,
          ),
        }));
      } else {
        set((state) => ({
          notes: state.notes.filter((note) => belongsTo(note, ownerUid)),
        }));
      }

      const { notes, cursor } = await withTimeout(listNotes(ownerUid), LOAD_TIMEOUT_MS);
      if (requestId !== loadRequestId) return;

      const merged = mergePending(
        notes,
        get().notes.filter((note) => belongsTo(note, ownerUid)),
        startedAt,
      );
      set({
        notes: merged,
        cursor,
        hasMore: Boolean(cursor),
        loadStatus: 'idle',
        loadError: null,
      });

      for (const [noteId, editedAt] of editedNoteTitles) {
        if (editedAt < startedAt) editedNoteTitles.delete(noteId);
      }

      safeCache(ownerUid, merged);
      await syncPendingNotes(ownerUid, set, get);
      await resumePendingUploads(ownerUid, set, get);
      if (requestId !== loadRequestId) return;
      reconcileDeletions(ownerUid, notes, Boolean(cursor)).catch(() => {});
    } catch (_error) {
      if (requestId !== loadRequestId) return;
      await syncPendingNotes(ownerUid, set, get);
      await resumePendingUploads(ownerUid, set, get);
      if (requestId !== loadRequestId) return;
      set({
        loadStatus: 'error',
        loadError: get().notes.length > 0
          ? 'Could not refresh notes. Showing saved copies.'
          : 'Check your connection and try again.',
      });
    }
  },

  loadMore: async (ownerUid) => {
    const { cursor, notes, loadStatus } = get();
    if (!cursor || loadStatus === 'loading') {
      return;
    }
    set({ loadStatus: 'loading', loadError: null });
    try {
      const page = await listNotes(ownerUid, { cursor });
      const merged = mergeUnique(notes, page.notes);
      set({
        notes: merged,
        cursor: page.cursor,
        hasMore: Boolean(page.cursor),
        loadStatus: 'idle',
      });
      safeCache(ownerUid, merged);
    } catch (_error) {
      set({
        loadStatus: 'error',
        loadError: 'Could not load more notes. Check your connection.',
      });
    }
  },

  addNote: async ({ ownerUid, file, title }) => {
    const noteId = makeNoteId();
    const noteTitle = title ?? file.name ?? 'Untitled';
    set({ status: 'uploading', error: null, uploadProgress: 0 });

    try {
      const { storagePath, downloadUrl } = await uploadNoteFile({
        file,
        ownerUid,
        noteId,
        onProgress: (percent) => set({ uploadProgress: percent }),
      });

      const localNote = {
        id: noteId,
        noteId,
        ownerUid,
        title: noteTitle,
        filePath: storagePath,
        downloadUrl,
        fileType: file.mimeType,
        size: file.size,
        status: 'ready',
        createdAt: new Date().toISOString(),
        pendingSync: true,
      };

      const updated = [localNote, ...get().notes];
      set({ notes: updated, status: 'idle', uploadProgress: 100 });
      safeCache(ownerUid, updated);

      Promise.resolve()
        .then(() => createNote({
          noteId,
          ownerUid,
          title: noteTitle,
          storagePath,
          fileType: file.mimeType,
          size: file.size,
          downloadUrl,
        }))
        .then(() => {
          const synced = get().notes.map((note) =>
            noteKey(note) === noteId ? { ...note, pendingSync: false } : note,
          );
          set({ notes: synced });
          editedNoteTitles.set(noteId, Date.now());
          safeCache(ownerUid, synced);
        })
        .catch(() => {
          set({ error: 'Upload complete. Library details will sync when the connection returns.' });
        });
      return localNote;
    } catch (error) {
      try {
        await addPendingUpload({
          noteId,
          ownerUid,
          title: noteTitle,
          localUri: file.uri,
          mimeType: file.mimeType,
          size: file.size,
        });
      } catch (_cacheError) {}
      set({ error: error.message, status: 'error', uploadProgress: 0 });
      throw error;
    }
  },

  removeNote: async (noteId, ownerUid) => {
    const previous = get().notes;
    const remaining = previous.filter((note) => noteKey(note) !== noteId);
    deletedNoteIds.add(noteId);
    set({ notes: remaining });
    safeCache(ownerUid, remaining);

    try {
      await addNoteDeletion(ownerUid, noteId);
    } catch (_error) {}

    try {
      const note = await getNote(noteId, ownerUid);
      if (note && note.filePath) {
        await deleteNoteFile(note.filePath);
      }
      await deleteNote(noteId);
    } catch (_error) {}
  },

  renameNote: ({ noteId, ownerUid, title }) => {
    const trimmed = (title ?? '').trim();
    if (!trimmed) {
      throw new Error('Note name cannot be empty.');
    }

    const previous = get().notes;
    const original = previous.find((note) => noteKey(note) === noteId);
    const updated = previous.map((note) =>
      noteKey(note) === noteId ? { ...note, title: trimmed } : note,
    );
    editedNoteTitles.set(noteId, Date.now());
    set({ notes: updated });
    safeCache(ownerUid, updated);

    if (original?.pendingSync) {
      return Promise.resolve();
    }

    return updateNote({ noteId, ownerUid, title: trimmed })
      .then((result) => {
        editedNoteTitles.set(noteId, Date.now());
        return result;
      })
      .catch((error) => {
        const current = get().notes;
        const pending = current.map((note) =>
          noteKey(note) === noteId ? { ...note, pendingSync: true } : note,
        );
        editedNoteTitles.set(noteId, Date.now());
        set({ notes: pending });
        safeCache(ownerUid, pending);
        throw error;
      });
  },

  clear: async (ownerUid) => {
    loadRequestId += 1;
    deletedNoteIds.clear();
    editedNoteTitles.clear();
    if (ownerUid) {
      await Promise.resolve(clearUserCache(ownerUid)).catch(() => {});
    }
    set({
      notes: [],
      cursor: null,
      hasMore: false,
      error: null,
      status: 'idle',
      loadStatus: 'idle',
      loadError: null,
      uploadProgress: 0,
    });
  },

  clearError: () => set({ error: null }),
  clearLoadError: () => set({ loadError: null }),
}));

export default useNotesStore;
