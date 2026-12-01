import { deleteObject, getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';

import { getFirebaseStorage } from '../src/services/firebase/client';
import { deleteNoteFile, uploadNoteFile } from '../src/services/firebase/storage';

jest.mock('firebase/storage', () => ({
  deleteObject: jest.fn(),
  getDownloadURL: jest.fn(),
  ref: jest.fn(),
  uploadBytesResumable: jest.fn(),
}));

jest.mock('../src/services/firebase/client', () => ({
  getFirebaseStorage: jest.fn(),
}));

const originalFetch = global.fetch;
const storage = { id: 'storage' };
const storageRef = { fullPath: 'notes/uid-1/note-1.pdf' };
const uploadTask = {
  snapshot: { ref: storageRef },
  on: jest.fn((_event, onProgress, _onError, onComplete) => {
    onProgress({ bytesTransferred: 4, totalBytes: 8 });
    onComplete();
  }),
};
const fileBlob = { type: 'application/pdf' };

describe('Firebase Storage service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getFirebaseStorage.mockReturnValue(storage);
    ref.mockReturnValue(storageRef);
    uploadBytesResumable.mockReturnValue(uploadTask);
    getDownloadURL.mockResolvedValue('https://storage.example/note-1.pdf');
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      blob: jest.fn().mockResolvedValue(fileBlob),
    });
  });

  afterAll(() => {
    if (originalFetch) {
      global.fetch = originalFetch;
    } else {
      delete global.fetch;
    }
  });

  it('uploads to the owner-scoped Firebase path and reports progress', async () => {
    const onProgress = jest.fn();

    const result = await uploadNoteFile({
      file: { uri: 'file:///note.pdf', name: 'note.pdf', mimeType: 'application/pdf', size: 8 },
      ownerUid: 'uid-1',
      noteId: 'note-1',
      onProgress,
    });

    expect(ref).toHaveBeenCalledWith(storage, 'notes/uid-1/note-1.pdf');
    expect(uploadBytesResumable).toHaveBeenCalledWith(storageRef, fileBlob, {
      contentType: 'application/pdf',
      customMetadata: { ownerUid: 'uid-1', noteId: 'note-1' },
    });
    expect(onProgress).toHaveBeenCalledWith(50);
    expect(result).toEqual({
      storagePath: 'notes/uid-1/note-1.pdf',
      downloadUrl: 'https://storage.example/note-1.pdf',
    });
  });

  it('rejects invalid files before starting an upload', async () => {
    await expect(
      uploadNoteFile({
        file: { uri: 'file:///note.zip', name: 'note.zip', mimeType: 'application/zip', size: 8 },
        ownerUid: 'uid-1',
        noteId: 'note-1',
      }),
    ).rejects.toThrow('Unsupported file type');

    expect(uploadBytesResumable).not.toHaveBeenCalled();
  });

  it('distinguishes a missing Firebase Storage bucket from a network problem', async () => {
    uploadTask.on.mockImplementationOnce((_event, _onProgress, onError) => {
      onError({ code: 'storage/bucket-not-found' });
    });

    await expect(uploadNoteFile({
      file: { uri: 'file:///note.pdf', name: 'note.pdf', mimeType: 'application/pdf', size: 8 },
      ownerUid: 'uid-1',
      noteId: 'note-1',
    })).rejects.toThrow('Firebase Storage bucket was not found.');
  });

  it('recognizes a missing bucket returned as an unknown Firebase error', async () => {
    uploadTask.on.mockImplementationOnce((_event, _onProgress, onError) => {
      onError({
        code: 'storage/unknown',
        serverResponse: JSON.stringify({ error: { code: 404, message: 'Not Found.' } }),
      });
    });

    await expect(uploadNoteFile({
      file: { uri: 'file:///note.pdf', name: 'note.pdf', mimeType: 'application/pdf', size: 8 },
      ownerUid: 'uid-1',
      noteId: 'note-1',
    })).rejects.toThrow('Firebase Storage bucket was not found.');
  });

  it('explains when Firebase Storage rules reject the signed-in user', async () => {
    uploadTask.on.mockImplementationOnce((_event, _onProgress, onError) => {
      onError({ code: 'storage/unauthorized' });
    });

    await expect(uploadNoteFile({
      file: { uri: 'file:///note.pdf', name: 'note.pdf', mimeType: 'application/pdf', size: 8 },
      ownerUid: 'uid-1',
      noteId: 'note-1',
    })).rejects.toThrow('Check that Storage rules allow your signed-in account');
  });

  it('reports local file read failures separately from Firebase upload failures', async () => {
    global.fetch.mockRejectedValueOnce(new Error('Network request failed'));

    await expect(uploadNoteFile({
      file: { uri: 'file:///missing.pdf', name: 'missing.pdf', mimeType: 'application/pdf', size: 8 },
      ownerUid: 'uid-1',
      noteId: 'note-1',
    })).rejects.toThrow('Could not read the selected file.');
    expect(uploadBytesResumable).not.toHaveBeenCalled();
  });

  it('deletes the Firebase object and treats missing files as already deleted', async () => {
    await deleteNoteFile('notes/uid-1/note-1.pdf');
    expect(ref).toHaveBeenCalledWith(storage, 'notes/uid-1/note-1.pdf');
    expect(deleteObject).toHaveBeenCalledWith(storageRef);

    deleteObject.mockRejectedValueOnce({ code: 'storage/object-not-found' });
    await expect(deleteNoteFile('notes/uid-1/missing.pdf')).resolves.toBeUndefined();
  });
});
