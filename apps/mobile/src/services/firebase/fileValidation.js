export const ALLOWED_MIME_TYPES = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
  'text/plain': 'txt',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
};

const MIME_BY_EXTENSION = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  pdf: 'application/pdf',
  txt: 'text/plain',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

function extensionOf(name) {
  const match = /\.([a-z0-9]+)$/i.exec(name ?? '');
  return match ? match[1].toLowerCase() : '';
}

export function resolveMimeType(file) {
  const mime = String(file?.mimeType || file?.type || '')
    .split(';', 1)[0]
    .trim()
    .toLowerCase();
  if (ALLOWED_MIME_TYPES[mime]) return mime;
  return MIME_BY_EXTENSION[extensionOf(file?.name)] || mime;
}

export function validateNoteFile(file) {
  if (!file) {
    return { valid: false, error: 'No file selected.' };
  }

  if (!ALLOWED_MIME_TYPES[file.mimeType]) {
    return {
      valid: false,
      error: 'Unsupported file type. Use JPG, PNG, WEBP, PDF, DOCX or TXT.',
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

export function fileNameForTitle(title, file) {
  const safeTitle = String(title ?? '').trim().replace(/[\\/]/g, '-');
  if (!safeTitle) return '';

  const extension = extensionOf(file?.name) || extensionForMimeType(resolveMimeType(file));
  if (!extension) return safeTitle;

  const suffix = `.${extension}`;
  const base = safeTitle.toLowerCase().endsWith(suffix) ? safeTitle.slice(0, -suffix.length) : safeTitle;
  return `${base}${suffix}`;
}

export function buildNoteStoragePath(ownerUid, noteId, mimeType) {
  const ext = extensionForMimeType(mimeType) ?? 'bin';
  return `notes/${ownerUid}/${noteId}.${ext}`;
}

export default {
  ALLOWED_MIME_TYPES,
  MAX_FILE_SIZE_BYTES,
  extensionOf,
  resolveMimeType,
  validateNoteFile,
  extensionForMimeType,
  fileNameForTitle,
  buildNoteStoragePath,
};
