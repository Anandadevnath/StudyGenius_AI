export const ALLOWED_MIME_TYPES = {
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'text/plain': 'txt',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export function validateNoteFile(file) {
  if (!file) {
    return { valid: false, error: 'No file selected.' };
  }

  if (!ALLOWED_MIME_TYPES[file.mimeType]) {
    return {
      valid: false,
      error: 'Unsupported file type. Use PDF, DOCX, TXT, JPG, or PNG.',
    };
  }

  if (typeof file.size !== 'number' || file.size <= 0) {
    return { valid: false, error: 'File appears to be empty.' };
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `File is too large. Maximum size is ${MAX_FILE_SIZE_BYTES / (1024 * 1024)} MB.`,
    };
  }

  return { valid: true, error: null };
}

export function extensionForMimeType(mimeType) {
  return ALLOWED_MIME_TYPES[mimeType] ?? null;
}

export function buildNoteStoragePath(ownerUid, noteId, mimeType) {
  const ext = extensionForMimeType(mimeType) ?? 'bin';
  return `notes/${ownerUid}/${noteId}.${ext}`;
}

export default {
  ALLOWED_MIME_TYPES,
  MAX_FILE_SIZE_BYTES,
  validateNoteFile,
  extensionForMimeType,
  buildNoteStoragePath,
};
