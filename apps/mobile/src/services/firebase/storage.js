import { Platform } from 'react-native';

import * as FileSystem from 'expo-file-system/legacy';

import { validateNoteFile } from './fileValidation';

const UPLOAD_TIMEOUT_MS = 60_000;
const UPLOAD_TIMEOUT_MESSAGE = 'Upload timed out. Check your connection and try again.';

export async function uploadNoteFile({ file, ownerUid, noteId, onProgress }) {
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
        } catch (_error) {}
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
    if (/isn't readable|doesn't have permission/.test(String(err?.message))) {
      result = await uploadWithFetch({ url: CLOUDINARY_API_URL, file, parameters });
      return finishUpload(result, onProgress);
    }
    const reason = String(err?.message || '').split('Caused by:').pop().trim();
    throw new Error(`Upload failed: ${reason || 'network error'}`);
  }

  return finishUpload(result, onProgress);
}

function finishUpload(result, onProgress) {
  if (!result?.public_id || !result?.secure_url) {
    throw new Error(result?.error?.message || 'Upload failed. Please try again.');
  }
  if (typeof onProgress === 'function') {
    onProgress(100);
  }
  return { storagePath: result.public_id, downloadUrl: result.secure_url };
}

// XHR (not fetch): React Native's XHR sends {uri,name,type} parts natively, bypassing Expo Go's file permission check.
function uploadWithFetch({ url, file, parameters }) {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    form.append('file', { uri: file.uri, name: file.name ?? 'upload', type: file.mimeType });
    for (const [key, value] of Object.entries(parameters)) form.append(key, value);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    xhr.onload = () => {
      try {
        resolve(JSON.parse(xhr.responseText));
      } catch {
        reject(new Error('Upload failed. Please try again.'));
      }
    };
    xhr.onerror = () => reject(new Error('Upload failed: network error'));
    xhr.send(form);
  });
}

async function uploadFromWeb({ url, file, parameters, onProgress }) {
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timeoutId = setTimeout(() => controller?.abort(), UPLOAD_TIMEOUT_MS);
  try {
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
    const reason = String(err?.message || '').split('Caused by:').pop().trim();
    throw new Error(`Upload failed: ${reason || 'network error'}`);
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function deleteNoteFile() {
  return;
}

export default { uploadNoteFile, deleteNoteFile };
