import { Platform } from 'react-native';

import * as FileSystem from 'expo-file-system/legacy';

import { validateNoteFile } from './fileValidation';

const UPLOAD_TIMEOUT_MS = 60_000;
const UPLOAD_TIMEOUT_MESSAGE = 'Upload timed out. Check your connection and try again.';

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
  const parameters = {
    upload_preset: uploadPreset,
    folder: `notes/${ownerUid}`,
    public_id: noteId,
  };

  if (Platform.OS === 'web') {
    return uploadFromWeb({ url: CLOUDINARY_API_URL, file, parameters, onProgress });
  }

  // Native: stream straight from disk through an upload task. Unlike base64
  // FormData this keeps memory flat for large PDFs and reports real progress
  // instead of jumping 0% → 100%.
  const task = FileSystem.createUploadTask(
    CLOUDINARY_API_URL,
    file.uri,
    {
      uploadType: FileSystem.FileSystemUploadType.MULTIPART,
      fieldName: 'file',
      mimeType: file.mimeType,
      parameters,
    },
    (progress) => {
      if (typeof onProgress === 'function' && progress.totalBytesExpectedToSend > 0) {
        onProgress(Math.round((progress.totalBytesSent / progress.totalBytesExpectedToSend) * 100));
      }
    },
  );

  let result;
  try {
    let timeoutId;
    const timeout = new Promise((_, reject) => {
      timeoutId = setTimeout(() => {
        try {
          task.cancelAsync().catch(() => {});
        } catch (_error) {
          // The task may already have completed while the timeout fired.
        }
        reject(new Error(UPLOAD_TIMEOUT_MESSAGE));
      }, UPLOAD_TIMEOUT_MS);
    });
    let response;
    try {
      response = await Promise.race([task.uploadAsync(), timeout]);
    } finally {
      clearTimeout(timeoutId);
    }
    result = JSON.parse(response?.body ?? '');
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

async function uploadFromWeb({ url, file, parameters, onProgress }) {
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timeoutId = setTimeout(() => controller?.abort(), UPLOAD_TIMEOUT_MS);
  try {
    // Web: fetch the picked file's blob and append it to the form directly.
    const response = await fetch(file.uri, controller ? { signal: controller.signal } : undefined);
    const blob = await response.blob();

    const formData = new FormData();
    formData.append('file', blob, file.name ?? 'upload');
    for (const [key, value] of Object.entries(parameters)) {
      formData.append(key, value);
    }

    const cloudinaryResponse = await fetch(url, {
      method: 'POST',
      body: formData,
      ...(controller ? { signal: controller.signal } : {}),
    });
    const result = await cloudinaryResponse.json();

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
  } catch (err) {
    if (controller?.signal.aborted) {
      throw new Error(UPLOAD_TIMEOUT_MESSAGE);
    }
    throw new Error(`Upload failed: ${err?.message || 'network error'}`);
  } finally {
    clearTimeout(timeoutId);
  }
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
