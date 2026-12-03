export const ALLOWED_MIME_TYPES = {
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'text/plain': 'txt',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export const ALLOWED_MIME_TYPE_LIST = Object.keys(ALLOWED_MIME_TYPES);

export const ALLOWED_EXTENSIONS = ['pdf', 'docx', 'txt', 'jpg', 'jpeg', 'png', 'webp'];

const MIME_BY_EXTENSION = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  txt: 'text/plain',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

const MIME_ALIASES = {
  'application/x-pdf': 'application/pdf',
  'application/acrobat': 'application/pdf',
  'application/vnd.pdf': 'application/pdf',
};

export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export function extensionOf(name) {
  const match = /\.([a-z0-9]+)$/i.exec(name ?? '');
  return match ? match[1].toLowerCase() : '';
}

/** Pickers sometimes omit the MIME type; derive it from the file extension. */
export function resolveMimeType(file) {
  const mime = String(file?.mimeType || file?.type || '')
    .split(';', 1)[0]
    .trim()
    .toLowerCase();
  if (ALLOWED_MIME_TYPES[mime]) return mime;
  if (MIME_ALIASES[mime]) return MIME_ALIASES[mime];
  return MIME_BY_EXTENSION[extensionOf(file?.name)] || mime;
}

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

/** Builds a safe upload filename while preserving the selected file's format. */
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
  ALLOWED_MIME_TYPE_LIST,
  ALLOWED_EXTENSIONS,
  MAX_FILE_SIZE_BYTES,
  extensionOf,
  resolveMimeType,
  validateNoteFile,
  extensionForMimeType,
  fileNameForTitle,
  buildNoteStoragePath,
};
