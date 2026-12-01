import { Platform } from 'react-native';

import * as FileSystem from 'expo-file-system/legacy';

import { validateNoteFile, extensionForMimeType } from './fileValidation';

export async function uploadNoteFile({ file, ownerUid, noteId, onProgress }) {
  // Lazy env validation — only throw when upload is actually attempted.
  const cloudName = process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const uploadPreset = process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET;
  if (!cloudName || !uploadPreset) {
    throw new Error(
      'Cloudinary upload not configured.\n' +
        'Sign up at cloudinary.com (free, no CC), create an unsigned upload preset, ' +
        'then add EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME and EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET ' +
        'to apps/mobile/.env (copy from .env.example).',
    );
  }

  const { valid, error } = validateNoteFile(file);
  if (!valid) {
    throw new Error(error);
  }

  const CLOUDINARY_API_URL = `https://api.cloudinary.com/v1_1/${cloudName}/raw/upload`;
  const cloudinaryFileName = `${noteId}.${extensionForMimeType(file.mimeType) ?? 'bin'}`;

  let filePart;
  if (Platform.OS === 'web') {
    // Web: fetch the picked file's blob and append directly.
    const response = await fetch(file.uri);
    const blob = await response.blob();
    filePart = new File([blob], cloudinaryFileName, { type: file.mimeType });
  } else {
    // Native: read file as base64 and pass as data URI (Cloudinary accepts this).
    const base64 = await FileSystem.readAsStringAsync(file.uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    filePart = `data:${file.mimeType};base64,${base64}`;
  }

  const formData = new FormData();
  formData.append('file', filePart);
  formData.append('upload_preset', uploadPreset);
  formData.append('folder', `notes/${ownerUid}`);
  formData.append('public_id', noteId);
  formData.append('resource_type', 'raw');

  let result;
  try {
    const cloudinaryResponse = await fetch(CLOUDINARY_API_URL, {
      method: 'POST',
      body: formData,
    });
    result = await cloudinaryResponse.json();
  } catch (err) {
    throw new Error(`Upload failed: ${err?.message || 'network error'}`);
  }

  if (!result?.public_id || !result?.secure_url) {
    throw new Error(result?.error?.message || 'Upload failed. Please try again.');
  }

  if (typeof onProgress === 'function') {
    onProgress(100);
  }

  return {
    storagePath: result.public_id,
    downloadUrl: result.secure_url,
  };
}

/**
 * Deletes a note file. Unsigned Cloudinary uploads cannot be deleted from the
 * client (that requires the admin API secret), so this resolves without deleting.
 * The Firestore metadata removal (via deleteNote) is the authoritative cleanup;
 * leftover Cloudinary files are acceptable on the free tier.
 * @param {string} storagePath
 */
export async function deleteNoteFile() {
  return;
}

export default { uploadNoteFile, deleteNoteFile };
