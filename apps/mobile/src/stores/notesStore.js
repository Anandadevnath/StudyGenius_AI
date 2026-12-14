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
import { fileNameForTitle } from '../services/firebase/fileValidation';

function makeNoteId() {
  return `note_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function noteKey(note) {
  return note?.noteId ?? note?.id;
}

/** Caches without letting a cache failure break the caller (or tests). */
function safeCache(ownerUid, notes) {
  try {
    Promise.resolve(cacheNotes(ownerUid, notes)).catch(() => {});
  } catch (_error) {
    // Best effort only.
  }
}

function belongsTo(note, ownerUid) {
  return !note?.ownerUid || note.ownerUid === ownerUid;
}

// Notes deleted during this session must not be resurrected by an in-flight
// load. The set is rehydrated from SQLite on every load so it also covers
// deletions made in an earlier run or before a sign-out.
const deletedNoteIds = new Set();

// Renames whose remote write is not confirmed yet. Protects a new title from
// being clobbered by an in-flight load's older response (maps noteId → time).
const editedNoteTitles = new Map();

/** Loads persisted note deletion intents into memory. */
async function hydrateDeletionIntents(ownerUid) {
  const ids =
    (await Promise.resolve()
      .then(() => getNoteDeletions(ownerUid))
      .catch(() => [])) ?? [];
  for (const noteId of ids) {
    deletedNoteIds.add(noteId);
  }
  return ids;
}

/**
 * Retries unconfirmed note deletions. An intent is only dropped when the note
 * is absent from a complete remote list (a partial page proves nothing).
 */
async function reconcileDeletions(ownerUid, remoteNotes, hasMore) {
  const remoteIds = new Set(remoteNotes.map(noteKey));
  const ids =
    (await Promise.resolve()
      .then(() => getNoteDeletions(ownerUid))
      .catch(() => [])) ?? [];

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
    } catch (_error) {
      // Keep the intent and retry on the next load.
    }
  }
}

/**
 * Keeps local notes that are not in the remote result yet:
 * - notes that have not finished syncing, and
 * - notes uploaded after the current load request started.
 * Remote rows whose title was edited locally while the load was in flight
 * keep the edited title so a rename can never be clobbered by the response.
 */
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

/** Appends a page without duplicating notes that are already loaded. */
function mergeUnique(baseNotes, extraNotes) {
  const keys = new Set(baseNotes.map(noteKey));
  return [
    ...baseNotes,
    ...extraNotes.filter((note) => !keys.has(noteKey(note)) && !deletedNoteIds.has(noteKey(note))),
  ];
}

/** Retries metadata writes for notes that only exist on this device. */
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
      // Keep the guard through this load: its Firestore read may have started
      // before the write completed and can still return the older title.
      editedNoteTitles.set(noteKey(note), Date.now());
    } catch (_error) {
      // Keep it pending; the next load or upload will retry.
    }
  }
  safeCache(ownerUid, get().notes);
}

/** Retries uploads whose earlier attempt failed after the file was picked. */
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
    } catch (_error) {
      // Keep the draft and retry on the next successful load.
    }
  }
  safeCache(ownerUid, get().notes);
}

// Ignores responses from older loads so a slow request cannot overwrite newer data.
let loadRequestId = 0;

const LOAD_TIMEOUT_MS = 8000;

// Firestore reads can hang forever offline; fail fast so the UI never spins.
function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('timeout')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export const useNotesStore = create((set, get) => ({
  notes: [],
  status: 'idle', // idle | uploading | error (upload lifecycle)
  error: null,
  uploadProgress: 0,
  loadStatus: 'idle', // idle | loading | error
  loadError: null,
  cursor: null,
  hasMore: false,

  /** Loads notes from cache first, then refreshes from Firestore. */
  load: async (ownerUid) => {
    if (!ownerUid) {
      set({ notes: [], loadStatus: 'idle', loadError: null });
      return;
    }

    const requestId = ++loadRequestId;
    const startedAt = Date.now();
    set({ loadStatus: 'loading', loadError: null });

    try {
      // Persisted delete intents keep removed notes hidden across restarts.
      await hydrateDeletionIntents(ownerUid);
      if (requestId !== loadRequestId) return;

      // A broken cache must not block the network refresh.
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
        // Never keep another account's notes on screen while the network call runs.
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

      // This response began after the edit, so it can now confirm and replace
      // the temporary local-title guard.
      for (const [noteId, editedAt] of editedNoteTitles) {
        if (editedAt < startedAt) editedNoteTitles.delete(noteId);
      }

      // Caching is best-effort: a cache failure must never hide fresh notes.
      safeCache(ownerUid, merged);
      // Retry after merging so a successful sync cannot make a local note
      // disappear from the result of this same load.
      await syncPendingNotes(ownerUid, set, get);
      await resumePendingUploads(ownerUid, set, get);
      if (requestId !== loadRequestId) return;
      // Retry deletes that Firestore has not confirmed yet.
      reconcileDeletions(ownerUid, notes, Boolean(cursor)).catch(() => {});
    } catch (_error) {
      if (requestId !== loadRequestId) return;
      // The network read failed, but local drafts and metadata can still be
      // retried (and remain visible if the remote service is unavailable).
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

  /** Loads the next page using the stored cursor. */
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

  /** Uploads a file and creates its note metadata. On failure, saves a pending draft. */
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

      // Show the note immediately, then persist metadata. It is marked as
      // pending so a refresh keeps it until Firestore confirms the write.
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
          // The file is uploaded. Keep its metadata pending and retry on load.
          set({ error: 'Upload complete. Library details will sync when the connection returns.' });
        });
      return localNote;
    } catch (error) {
      // Save a pending draft (offline fallback). The status MUST still flip to
      // 'error' so the UI never hangs on 'uploading'.
      try {
        await addPendingUpload({
          noteId,
          ownerUid,
          title: noteTitle,
          localUri: file.uri,
          mimeType: file.mimeType,
          size: file.size,
        });
      } catch (_cacheError) {
        // Non-fatal: draft persistence is best-effort.
      }
      set({ error: error.message, status: 'error', uploadProgress: 0 });
      throw error;
    }
  },

  /**
   * Deletes a note optimistically and records a durable deletion intent. If
   * the network delete fails, the note stays hidden and is retried later
   * instead of popping back into the library.
   */
  removeNote: async (noteId, ownerUid) => {
    // Optimistic: remove from local state FIRST so the UI updates instantly.
    const previous = get().notes;
    const remaining = previous.filter((note) => noteKey(note) !== noteId);
    deletedNoteIds.add(noteId);
    set({ notes: remaining });
    safeCache(ownerUid, remaining);

    // Persist the intent before the network call so a restart cannot restore
    // the note from a stale Firestore response.
    try {
      await addNoteDeletion(ownerUid, noteId);
    } catch (_error) {
      // Cache is best-effort; still attempt the remote delete below.
    }

    try {
      const note = await getNote(noteId, ownerUid);
      if (note && note.filePath) {
        await deleteNoteFile(note.filePath);
      }
      await deleteNote(noteId);
      // The intent stays until a complete remote read proves the note is gone.
    } catch (_error) {
      // Stay deleted locally and retry on the next load.
    }
  },

  /** Renames locally immediately, then syncs the change with Firestore. */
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

    // A pending note has no Firestore document yet; its new title is included
    // when the metadata write is retried.
    if (original?.pendingSync) {
      return Promise.resolve();
    }

    return updateNote({ noteId, ownerUid, title: trimmed })
      .then((result) => {
        // Keep the guard until a subsequent Firestore read started after this
        // write, since an older in-flight read can still return stale data.
        editedNoteTitles.set(noteId, Date.now());
        return result;
      })
      .catch((error) => {
        // Keep the user's title across refreshes and sign-outs. A later load
        // retries this metadata write through syncPendingNotes.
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

  /** Clears cached notes for a user on sign-out. */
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
