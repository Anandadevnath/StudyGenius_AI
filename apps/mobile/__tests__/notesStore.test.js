/**
 * notesStore tests — upload orchestration, cache-first load, and draft
 * fallback. Storage, notes metadata, and cache services are mocked.
 */
import { uploadNoteFile, deleteNoteFile } from '../src/services/firebase/storage';
import {
  createNote,
  listNotes,
  getNote,
  deleteNote,
  updateNote,
} from '../src/services/firebase/notes';
import {
  cacheNotes,
  getCachedNotes,
  addPendingUpload,
  addNoteDeletion,
  getNoteDeletions,
  removeNoteDeletion,
  getPendingUploads,
  removePendingUpload,
} from '../src/services/database/cache';
import { useNotesStore } from '../src/stores/notesStore';

jest.mock('../src/services/firebase/storage', () => ({
  uploadNoteFile: jest.fn(),
  deleteNoteFile: jest.fn(),
}));

jest.mock('../src/services/firebase/notes', () => ({
  createNote: jest.fn(),
  listNotes: jest.fn(),
  getNote: jest.fn(),
  deleteNote: jest.fn(),
  updateNote: jest.fn(),
}));

jest.mock('../src/services/database/cache', () => ({
  cacheNotes: jest.fn(),
  getCachedNotes: jest.fn(),
  addPendingUpload: jest.fn(),
  addNoteDeletion: jest.fn().mockResolvedValue(),
  getNoteDeletions: jest.fn().mockResolvedValue([]),
  removeNoteDeletion: jest.fn().mockResolvedValue(),
  getPendingUploads: jest.fn().mockResolvedValue([]),
  removePendingUpload: jest.fn().mockResolvedValue(),
  clearUserCache: jest.fn(),
}));

const file = { uri: 'file://a.pdf', name: 'a.pdf', mimeType: 'application/pdf', size: 1000 };

describe('notesStore', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getCachedNotes.mockResolvedValue([]);
    getNoteDeletions.mockResolvedValue([]);
    useNotesStore.setState({
      notes: [],
      status: 'idle',
      error: null,
      uploadProgress: 0,
      loadStatus: 'idle',
      loadError: null,
      cursor: null,
      hasMore: false,
    });
  });

  it('load shows cached notes then refreshes from Firestore', async () => {
    getCachedNotes.mockResolvedValue([{ noteId: 'cached-1', title: 'Cached' }]);
    listNotes.mockResolvedValue({ notes: [{ id: 'n1', title: 'Fresh' }], cursor: null });

    await useNotesStore.getState().load('uid-1');

    expect(getCachedNotes).toHaveBeenCalledWith('uid-1');
    expect(useNotesStore.getState().notes).toEqual([{ id: 'n1', title: 'Fresh' }]);
    expect(cacheNotes).toHaveBeenCalled();
  });

  it('addNote uploads, creates metadata, and prepends the note', async () => {
    uploadNoteFile.mockImplementation(async ({ onProgress }) => {
      onProgress?.(50);
      return { storagePath: 'notes/uid-1/x.pdf', downloadUrl: 'https://x' };
    });
    createNote.mockResolvedValue({ noteId: 'x', title: 'a.pdf', ownerUid: 'uid-1' });

    await useNotesStore.getState().addNote({ ownerUid: 'uid-1', file, title: 'a.pdf' });

    expect(uploadNoteFile).toHaveBeenCalled();
    expect(createNote).toHaveBeenCalled();
    expect(useNotesStore.getState().notes[0].title).toBe('a.pdf');
    expect(useNotesStore.getState().uploadProgress).toBe(100);
    expect(useNotesStore.getState().notes[0].noteId).toMatch(/^note_/);
  });

  it('addNote saves a pending draft when upload fails', async () => {
    uploadNoteFile.mockRejectedValue(new Error('Upload failed.'));

    await expect(
      useNotesStore.getState().addNote({ ownerUid: 'uid-1', file, title: 'a.pdf' }),
    ).rejects.toThrow('Upload failed.');

    expect(addPendingUpload).toHaveBeenCalledWith(
      expect.objectContaining({ ownerUid: 'uid-1', localUri: file.uri, mimeType: file.mimeType }),
    );
    expect(useNotesStore.getState().status).toBe('error');
  });

  it('load keeps fresh notes even when caching fails', async () => {
    getCachedNotes.mockResolvedValue([]);
    listNotes.mockResolvedValue({ notes: [{ id: 'n1', title: 'Fresh' }], cursor: null });
    cacheNotes.mockRejectedValue(new Error('cache unavailable'));

    await useNotesStore.getState().load('uid-1');

    expect(useNotesStore.getState().notes).toEqual([{ id: 'n1', title: 'Fresh' }]);
    expect(useNotesStore.getState().loadError).toBeNull();
  });

  it('load keeps locally-created notes that have not synced yet', async () => {
    getCachedNotes.mockResolvedValue([]);
    createNote.mockResolvedValue({});
    useNotesStore.setState({
      notes: [{ id: 'p1', noteId: 'p1', ownerUid: 'uid-1', title: 'Local', pendingSync: true }],
    });
    listNotes.mockResolvedValue({
      notes: [{ id: 'n1', ownerUid: 'uid-1', title: 'Remote' }],
      cursor: null,
    });

    await useNotesStore.getState().load('uid-1');

    const ids = useNotesStore.getState().notes.map((note) => note.noteId ?? note.id);
    expect(ids).toEqual(['p1', 'n1']);
  });

  it('loadMore appends the next page without dropping loaded notes', async () => {
    useNotesStore.setState({
      notes: [{ id: 'n1', ownerUid: 'uid-1' }],
      cursor: { id: 'n1' },
      hasMore: true,
    });
    listNotes.mockResolvedValue({ notes: [{ id: 'n2', ownerUid: 'uid-1' }], cursor: null });

    await useNotesStore.getState().loadMore('uid-1');

    const ids = useNotesStore.getState().notes.map((note) => note.noteId ?? note.id);
    expect(ids).toEqual(['n1', 'n2']);
    expect(useNotesStore.getState().hasMore).toBe(false);
  });

  it('addNote keeps the note visible when metadata sync fails', async () => {
    uploadNoteFile.mockResolvedValue({
      storagePath: 'notes/uid-1/x.pdf',
      downloadUrl: 'https://x',
    });
    createNote.mockRejectedValue(new Error('offline'));

    const result = await useNotesStore
      .getState()
      .addNote({ ownerUid: 'uid-1', file, title: 'a.pdf' });

    expect(result.pendingSync).toBe(true);
    expect(useNotesStore.getState().notes[0].title).toBe('a.pdf');
    expect(useNotesStore.getState().notes[0].pendingSync).toBe(true);
    expect(useNotesStore.getState().status).toBe('idle');
  });

  it('returns after upload even when Firestore metadata confirmation is still pending', async () => {
    uploadNoteFile.mockResolvedValue({
      storagePath: 'notes/uid-1/x.pdf',
      downloadUrl: 'https://x',
    });
    createNote.mockReturnValue(new Promise(() => {}));

    const result = await Promise.race([
      useNotesStore.getState().addNote({ ownerUid: 'uid-1', file, title: 'a.pdf' }),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Upload flow remained pending')), 250)),
    ]);

    expect(result.pendingSync).toBe(true);
    expect(useNotesStore.getState().status).toBe('idle');
    expect(useNotesStore.getState().notes[0].title).toBe('a.pdf');
  });

  it('clear removes notes and resets load state for the next account', async () => {
    useNotesStore.setState({
      notes: [{ id: 'n1' }],
      loadStatus: 'error',
      loadError: 'boom',
      error: 'upload failed',
    });

    await useNotesStore.getState().clear('uid-1');

    expect(useNotesStore.getState().notes).toEqual([]);
    expect(useNotesStore.getState().loadStatus).toBe('idle');
    expect(useNotesStore.getState().loadError).toBeNull();
    expect(useNotesStore.getState().error).toBeNull();
  });

  it('removeNote deletes the file and metadata, then updates state', async () => {
    useNotesStore.setState({ notes: [{ noteId: 'x', filePath: 'notes/uid-1/x.pdf' }] });
    getNote.mockResolvedValue({ noteId: 'x', filePath: 'notes/uid-1/x.pdf', ownerUid: 'uid-1' });
    deleteNoteFile.mockResolvedValue();
    deleteNote.mockResolvedValue();

    await useNotesStore.getState().removeNote('x', 'uid-1');

    expect(deleteNoteFile).toHaveBeenCalledWith('notes/uid-1/x.pdf');
    expect(deleteNote).toHaveBeenCalledWith('x');
    expect(addNoteDeletion).toHaveBeenCalledWith('uid-1', 'x');
    expect(useNotesStore.getState().notes).toEqual([]);
  });

  it('removeNote keeps the note hidden when the server delete fails', async () => {
    const note = { noteId: 'x', ownerUid: 'uid-1', title: 'Keep me' };
    useNotesStore.setState({ notes: [note] });
    getNote.mockResolvedValue({ noteId: 'x', filePath: 'notes/uid-1/x.pdf', ownerUid: 'uid-1' });
    deleteNoteFile.mockResolvedValue();
    deleteNote.mockRejectedValue(new Error('Delete failed.'));

    await useNotesStore.getState().removeNote('x', 'uid-1');

    expect(useNotesStore.getState().notes).toEqual([]);
    expect(addNoteDeletion).toHaveBeenCalledWith('uid-1', 'x');
  });

  it('load hides and retries a note with a persisted deletion intent', async () => {
    getNoteDeletions.mockResolvedValue(['x']);
    getCachedNotes.mockResolvedValue([{ noteId: 'x', title: 'Deleted' }]);
    listNotes.mockResolvedValue({ notes: [{ id: 'x', title: 'Deleted' }], cursor: null });
    deleteNote.mockResolvedValue();

    await useNotesStore.getState().load('uid-1');
    await new Promise((resolve) => setImmediate(resolve));

    expect(useNotesStore.getState().notes).toEqual([]);
    expect(deleteNote).toHaveBeenCalledWith('x');
    expect(removeNoteDeletion).toHaveBeenCalledWith('uid-1', 'x');
  });

  it('renameNote updates the title locally and in Firestore', async () => {
    useNotesStore.setState({ notes: [{ noteId: 'x', title: 'Old', ownerUid: 'uid-1' }] });
    updateNote.mockResolvedValue({ title: 'Renamed', updatedAt: 'now' });

    await useNotesStore.getState().renameNote({ noteId: 'x', ownerUid: 'uid-1', title: 'Renamed' });

    expect(updateNote).toHaveBeenCalledWith({ noteId: 'x', ownerUid: 'uid-1', title: 'Renamed' });
    expect(useNotesStore.getState().notes[0].title).toBe('Renamed');
    expect(cacheNotes).toHaveBeenCalledWith('uid-1', [
      { noteId: 'x', title: 'Renamed', ownerUid: 'uid-1' },
    ]);
  });

  it('updates the title immediately while the rename is saving', async () => {
    useNotesStore.setState({ notes: [{ noteId: 'x', title: 'Old', ownerUid: 'uid-1' }] });
    let finishUpdate;
    updateNote.mockImplementation(
      () =>
        new Promise((resolve) => {
          finishUpdate = resolve;
        }),
    );

    const savePromise = useNotesStore.getState().renameNote({
      noteId: 'x',
      ownerUid: 'uid-1',
      title: 'Renamed',
    });

    expect(useNotesStore.getState().notes[0].title).toBe('Renamed');

    finishUpdate();
    await savePromise;

    expect(useNotesStore.getState().notes[0].title).toBe('Renamed');
  });

  it('keeps a slow rename pending until Firestore saves it', async () => {
    jest.useFakeTimers();
    try {
      useNotesStore.setState({ notes: [{ noteId: 'x', title: 'Old', ownerUid: 'uid-1' }] });
      let finishUpdate;
      updateNote.mockImplementation(
        () =>
          new Promise((resolve) => {
            finishUpdate = resolve;
          }),
      );

      const savePromise = useNotesStore.getState().renameNote({
        noteId: 'x',
        ownerUid: 'uid-1',
        title: 'Renamed',
      });

      await jest.advanceTimersByTimeAsync(15_000);
      expect(useNotesStore.getState().notes[0].title).toBe('Renamed');

      finishUpdate();
      await expect(savePromise).resolves.toBeUndefined();
      expect(useNotesStore.getState().notes[0].title).toBe('Renamed');
    } finally {
      jest.useRealTimers();
    }
  });

  it('keeps a failed rename locally for retry and rejects empty titles', async () => {
    useNotesStore.setState({ notes: [{ noteId: 'x', title: 'Old', ownerUid: 'uid-1' }] });
    updateNote.mockRejectedValue(new Error('Update failed.'));

    await expect(
      useNotesStore.getState().renameNote({ noteId: 'x', ownerUid: 'uid-1', title: 'Renamed' }),
    ).rejects.toThrow('Update failed.');
    expect(useNotesStore.getState().notes[0]).toMatchObject({ title: 'Renamed', pendingSync: true });

    expect(() =>
      useNotesStore.getState().renameNote({ noteId: 'x', ownerUid: 'uid-1', title: '   ' }),
    ).toThrow('Note name cannot be empty.');
  });

  it('keeps a rename that was made while a load was in flight', async () => {
    updateNote.mockResolvedValue({});
    listNotes.mockImplementation(
      () =>
        new Promise((resolve) => {
          setTimeout(
            () =>
              resolve({
                notes: [{ id: 'n1', noteId: 'n1', ownerUid: 'uid-1', title: 'Old' }],
                cursor: null,
              }),
            10,
          );
        }),
    );
    useNotesStore.setState({
      notes: [{ id: 'n1', noteId: 'n1', ownerUid: 'uid-1', title: 'Old' }],
    });

    const loadPromise = useNotesStore.getState().load('uid-1');
    await Promise.resolve(); // let the load reach its listNotes await
    await useNotesStore.getState().renameNote({ noteId: 'n1', ownerUid: 'uid-1', title: 'New' });
    await loadPromise;

    expect(useNotesStore.getState().notes.map((note) => note.title)).toEqual(['New']);
  });

  it('resumes a saved draft upload after a successful load', async () => {
    listNotes.mockResolvedValue({ notes: [], cursor: null });
    getPendingUploads.mockResolvedValue([
      {
        noteId: 'draft-1',
        ownerUid: 'uid-1',
        title: 'Draft',
        localUri: 'file://draft.pdf',
        mimeType: 'application/pdf',
        size: 123,
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ]);
    uploadNoteFile.mockResolvedValue({
      storagePath: 'notes/uid-1/draft-1.pdf',
      downloadUrl: 'https://files/draft-1',
    });
    createNote.mockResolvedValue({});

    await useNotesStore.getState().load('uid-1');
    await new Promise((resolve) => setImmediate(resolve)); // let the resume finish

    expect(getPendingUploads).toHaveBeenCalledWith('uid-1');
    expect(uploadNoteFile).toHaveBeenCalledWith(
      expect.objectContaining({ ownerUid: 'uid-1', noteId: 'draft-1' }),
    );
    expect(createNote).toHaveBeenCalledWith(
      expect.objectContaining({ noteId: 'draft-1', title: 'Draft' }),
    );
    expect(removePendingUpload).toHaveBeenCalledWith('draft-1');
    expect(useNotesStore.getState().notes).toHaveLength(1);
    expect(useNotesStore.getState().notes[0]).toMatchObject({
      noteId: 'draft-1',
      title: 'Draft',
      pendingSync: false,
    });
  });

  it('keeps the draft when the resumed upload fails again', async () => {
    listNotes.mockResolvedValue({ notes: [], cursor: null });
    getPendingUploads.mockResolvedValue([
      { noteId: 'draft-1', ownerUid: 'uid-1', localUri: 'file://draft.pdf', size: 1 },
    ]);
    uploadNoteFile.mockRejectedValue(new Error('network down'));

    await useNotesStore.getState().load('uid-1');
    await new Promise((resolve) => setImmediate(resolve));

    expect(removePendingUpload).not.toHaveBeenCalled();
    expect(useNotesStore.getState().notes).toEqual([]);
  });
});
