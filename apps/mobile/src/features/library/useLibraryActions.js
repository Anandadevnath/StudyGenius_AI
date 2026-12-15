import { useCallback, useState } from 'react';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';

import { useToast } from '../../components/Toast';
import { useNotesStore } from '../../stores/notesStore';
import {
  ALLOWED_MIME_TYPES,
  MAX_FILE_SIZE_BYTES,
  resolveMimeType,
  fileNameForTitle,
} from '../../services/firebase/fileValidation';
import { formatBytes, pluralize } from '../../utils/format';

/**
 * Everything the Library does to notes: upload, rename, delete (one or many),
 * study, and the state of the sheets and dialogs those open.
 * `onUploaded` runs after a successful upload so the screen can show the new note.
 */
export function useLibraryActions({ ownerUid, storeNotes, onUploaded }) {
  const router = useRouter();
  const { showToast } = useToast();
  const addNote = useNotesStore((state) => state.addNote);
  const removeNote = useNotesStore((state) => state.removeNote);
  const renameNote = useNotesStore((state) => state.renameNote);

  // Upload
  const [uploadSheetVisible, setUploadSheetVisible] = useState(false);
  const [uploadNameVisible, setUploadNameVisible] = useState(false);
  const [uploadTitle, setUploadTitle] = useState('');
  const [selectedUpload, setSelectedUpload] = useState(null);
  const [uploadSaving, setUploadSaving] = useState(false);
  // Per-note sheets and dialogs
  const [menuNote, setMenuNote] = useState(null);
  const [studyNote, setStudyNote] = useState(null);
  const [viewerNote, setViewerNote] = useState(null);
  const [renameNoteId, setRenameNoteId] = useState(null);
  const [renameTitle, setRenameTitle] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  // Multi-select
  const [selectedIds, setSelectedIds] = useState([]);
  const [selecting, setSelecting] = useState(false);
  const [bulkDeleteVisible, setBulkDeleteVisible] = useState(false);

  const error = (title, err, fallback) =>
    showToast({ tone: 'error', title, message: err?.message || fallback });

  // ---- upload -------------------------------------------------------------
  const handleUpload = useCallback(
    async (rawFile) => {
      if (!ownerUid) {
        showToast({ tone: 'error', title: 'Not signed in', message: 'Sign in to upload study material.' });
        return;
      }
      const mime = resolveMimeType(rawFile);
      if (!ALLOWED_MIME_TYPES[mime]) {
        showToast({ tone: 'error', title: 'Unsupported format', message: 'Supported: JPG, PNG, WEBP.' });
        return;
      }
      // Some pickers omit the size; read it from the local file when needed.
      let size = rawFile.size;
      if ((typeof size !== 'number' || size <= 0) && rawFile.uri) {
        try {
          const info = await FileSystem.getInfoAsync(rawFile.uri);
          if (info?.size) size = info.size;
        } catch (_error) {
          // Falls through to the empty-file message.
        }
      }
      if (typeof size !== 'number' || size <= 0) {
        showToast({ tone: 'error', title: 'Empty file', message: 'That file has no readable content.' });
        return;
      }
      if (size > MAX_FILE_SIZE_BYTES) {
        showToast({
          tone: 'error',
          title: 'File too large',
          message: `Maximum file size is ${formatBytes(MAX_FILE_SIZE_BYTES)}.`,
        });
        return;
      }
      setSelectedUpload({ uri: rawFile.uri, name: rawFile.name || 'study-material', mimeType: mime, size });
      setUploadTitle('');
      setUploadNameVisible(true);
    },
    [ownerUid, showToast],
  );

  const handleAsset = useCallback(
    (result) => {
      const asset = !result.canceled && result.assets?.[0];
      if (!asset) return Promise.resolve();
      return handleUpload({
        uri: asset.uri,
        name: asset.fileName || `photo-${Date.now()}.jpg`,
        mimeType: asset.mimeType || 'image/jpeg',
        size: asset.fileSize,
      });
    },
    [handleUpload],
  );

  const pickFromGallery = useCallback(async () => {
    try {
      await handleAsset(await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 }));
    } catch (err) {
      error('Could not open gallery', err, 'Could not pick an image.');
    }
  }, [handleAsset]); // eslint-disable-line react-hooks/exhaustive-deps

  const takePhoto = useCallback(async () => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (permission.status !== 'granted') {
        showToast({ tone: 'error', title: 'Permission required', message: 'Allow camera access to take photos.' });
        return;
      }
      await handleAsset(await ImagePicker.launchCameraAsync({ quality: 0.8 }));
    } catch (err) {
      error('Camera error', err, 'Could not take photo.');
    }
  }, [handleAsset, showToast]); // eslint-disable-line react-hooks/exhaustive-deps

  const closeUploadName = useCallback(() => {
    if (uploadSaving) return;
    setUploadNameVisible(false);
    setSelectedUpload(null);
    setUploadTitle('');
  }, [uploadSaving]);

  const saveUpload = useCallback(async () => {
    const title = uploadTitle.trim();
    if (!selectedUpload || uploadSaving) return;
    if (!title) {
      showToast({ tone: 'error', title: 'Name required', message: 'Enter a name for this file.' });
      return;
    }
    if (!ownerUid) {
      showToast({ tone: 'error', title: 'Not signed in', message: 'Sign in to upload study material.' });
      return;
    }
    setUploadSaving(true);
    try {
      const result = await addNote({
        ownerUid,
        file: { ...selectedUpload, name: fileNameForTitle(title, selectedUpload) },
        title,
      });
      setUploadNameVisible(false);
      setSelectedUpload(null);
      setUploadTitle('');
      onUploaded?.();
      showToast({
        tone: 'success',
        title: 'Upload complete',
        message: result?.pendingSync
          ? `${title} is uploaded. Library details are syncing in the background.`
          : `${title} added to your library.`,
      });
    } catch (err) {
      error('Upload failed', err, 'Could not upload file.');
    } finally {
      setUploadSaving(false);
    }
  }, [uploadTitle, selectedUpload, uploadSaving, ownerUid, addNote, onUploaded, showToast]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- study --------------------------------------------------------------
  const openQuiz = useCallback(
    (note) => router.push({ pathname: '/quiz', params: { topic: note.title, noteId: note.id } }),
    [router],
  );

  const openSummary = useCallback(
    async (note) => {
      const raw = storeNotes.find((n) => (n.noteId ?? n.id) === note.id);
      let content = '';
      if (raw?.downloadUrl) {
        try {
          const res = await fetch(raw.downloadUrl);
          if (res.ok) content = await res.text();
        } catch (_err) {
          // The summary screen still opens with the title; the text can be pasted.
        }
      }
      router.push({ pathname: '/summary', params: { title: note.title, content } });
    },
    [storeNotes, router],
  );

  // ---- rename -------------------------------------------------------------
  const startRename = useCallback((note) => {
    setRenameNoteId(note.id);
    setRenameTitle(note.title || '');
  }, []);

  const closeRename = useCallback(() => {
    setRenameNoteId(null);
    setRenameTitle('');
  }, []);

  const saveRename = useCallback(() => {
    if (!renameNoteId) return;
    const title = renameTitle.trim();
    if (!title) {
      showToast({ tone: 'error', title: 'Invalid name', message: 'Note name cannot be empty.' });
      return;
    }
    // Optimistic: the store renames at once and rolls back if saving fails.
    renameNote({ noteId: renameNoteId, ownerUid, title }).catch((err) =>
      error('Rename failed', err, 'Could not save the new name.'),
    );
    closeRename();
  }, [renameNoteId, renameTitle, ownerUid, renameNote, closeRename, showToast]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- delete -------------------------------------------------------------
  const confirmDelete = useCallback(async () => {
    const target = deleteTarget;
    setDeleteTarget(null);
    if (!target) return;
    try {
      await removeNote(target.id, ownerUid);
      showToast({ tone: 'success', title: 'Deleted', message: 'Note removed from your library.' });
    } catch (err) {
      error('Delete failed', err, 'Could not delete note.');
    }
  }, [deleteTarget, removeNote, ownerUid, showToast]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- multi-select -------------------------------------------------------
  const startSelecting = useCallback((note) => {
    setSelecting(true);
    setSelectedIds(note ? [note.id] : []);
  }, []);

  const stopSelecting = useCallback(() => {
    setSelecting(false);
    setSelectedIds([]);
  }, []);

  const toggleSelected = useCallback((note) => {
    setSelectedIds((current) =>
      current.includes(note.id) ? current.filter((id) => id !== note.id) : [...current, note.id],
    );
  }, []);

  const confirmBulkDelete = useCallback(async () => {
    const ids = selectedIds;
    setBulkDeleteVisible(false);
    let failed = 0;
    for (const id of ids) {
      try {
        await removeNote(id, ownerUid);
      } catch (_err) {
        failed += 1;
      }
    }
    stopSelecting();
    if (failed) {
      showToast({ tone: 'error', title: 'Some notes were not deleted', message: `${pluralize(failed, 'note')} could not be removed.` });
    } else {
      showToast({ tone: 'success', title: 'Deleted', message: `${pluralize(ids.length, 'note')} removed.` });
    }
  }, [selectedIds, removeNote, ownerUid, stopSelecting, showToast]);

  return {
    upload: {
      sheetVisible: uploadSheetVisible,
      openSheet: () => setUploadSheetVisible(true),
      closeSheet: () => setUploadSheetVisible(false),
      nameVisible: uploadNameVisible,
      file: selectedUpload,
      title: uploadTitle,
      setTitle: setUploadTitle,
      saving: uploadSaving,
      pickFromGallery,
      takePhoto,
      closeName: closeUploadName,
      save: saveUpload,
    },
    study: { note: studyNote, open: setStudyNote, close: () => setStudyNote(null), openQuiz, openSummary },
    menu: { note: menuNote, open: setMenuNote, close: () => setMenuNote(null) },
    viewer: { note: viewerNote, open: setViewerNote, close: () => setViewerNote(null) },
    rename: { visible: Boolean(renameNoteId), title: renameTitle, setTitle: setRenameTitle, start: startRename, close: closeRename, save: saveRename },
    remove: { target: deleteTarget, ask: setDeleteTarget, cancel: () => setDeleteTarget(null), confirm: confirmDelete },
    select: {
      active: selecting,
      ids: selectedIds,
      start: startSelecting,
      stop: stopSelecting,
      toggle: toggleSelected,
      setAll: setSelectedIds,
      bulkDeleteVisible,
      askBulkDelete: () => setBulkDeleteVisible(true),
      cancelBulkDelete: () => setBulkDeleteVisible(false),
      confirmBulkDelete,
    },
  };
}

export default useLibraryActions;
