'use strict';

const logger = require('../utils/logger');

const MAX_INLINE_FILE_BYTES = 20 * 1024 * 1024;
const TEXT_MAX_CHARS = 50000;
const TEXT_MAX_BYTES = 200 * 1024;

const QUIZ_TEXT_TYPES = new Set(['text/plain']);
const QUIZ_INLINE_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

class FileContentError extends Error {
  constructor(message, status, code) {
    super(message);
    this.name = 'FileContentError';
    this.status = status;
    this.code = code;
  }
}

const ALLOWED_HOSTS = new Set(['firebasestorage.googleapis.com', 'storage.googleapis.com']);

const EXT_TYPES = {
  pdf: 'application/pdf',
  txt: 'text/plain',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

function detectFileType(file) {
  const mime = (file && file.fileType ? file.fileType : '').toLowerCase();
  if (QUIZ_TEXT_TYPES.has(mime)) {
    return 'text/plain';
  }
  if (QUIZ_INLINE_TYPES.has(mime)) {
    return mime;
  }
  const ext = (file && file.name ? file.name : '').toLowerCase().split('.').pop();
  return EXT_TYPES[ext] || mime || null;
}

function assertAllowedUrl(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    parsed = null;
  }
  if (!parsed || parsed.protocol !== 'https:' || !ALLOWED_HOSTS.has(parsed.hostname)) {
    throw new FileContentError('Study files must be stored in Firebase Storage.', 400, 'FILE_INVALID');
  }
}

async function fetchBytes(url, maxBytes, tooLargeMessage) {
  assertAllowedUrl(url);
  const fetchFailed = () =>
    new FileContentError('Could not download the selected study file.', 502, 'FILE_FETCH_FAILED');
  let res;
  try {
    res = await fetch(url, { redirect: 'error' });
  } catch (err) {
    // The URL carries an access token, so it is never logged.
    logger.error({ message: err && err.message }, 'Quiz file fetch failed');
    throw fetchFailed();
  }
  if (!res.ok) {
    throw fetchFailed();
  }
  const declared = Number(res.headers.get('content-length')) || 0;
  const buffer = declared > maxBytes ? null : Buffer.from(await res.arrayBuffer());
  if (!buffer || buffer.length > maxBytes) {
    throw new FileContentError(tooLargeMessage, 422, 'FILE_TOO_LARGE');
  }
  if (buffer.length === 0) {
    throw new FileContentError('The selected study file was empty.', 422, 'FILE_EMPTY');
  }
  return buffer;
}

/**
 * Loads study files and prepares Gemini-ready content parts.
 * - text/plain files contribute plain text.
 * - pdf/images contribute Gemini inline data parts (multimodal analysis).
 * @returns {Promise<Array<{text?: string, inline?: {mimeType: string, data: string}}>>}
 */
async function loadQuizFiles(files) {
  const parts = [];
  for (const file of files) {
    const url = file && file.url ? file.url : file && file.downloadUrl;
    const name = (file && file.name) || (file && file.title) || 'Study file';
    const fileType = detectFileType(file);

    if (!url) {
      throw new FileContentError('Each selected file needs a download URL.', 400, 'FILE_INVALID');
    }

    if (fileType === 'text/plain') {
      const buffer = await fetchBytes(url, TEXT_MAX_BYTES, 'The selected text file is too large (max 200 KB).');
      parts.push({ text: buffer.toString('utf8').slice(0, TEXT_MAX_CHARS), name });
      continue;
    }

    if (!fileType) {
      throw new FileContentError(
        `"${name}" is not supported for quiz generation yet. Use PDF, TXT, JPG, or PNG.`,
        400,
        'FILE_UNSUPPORTED',
      );
    }

    const buffer = await fetchBytes(
      url,
      MAX_INLINE_FILE_BYTES,
      'The selected file is too large for quiz generation (max 20 MB).',
    );
    parts.push({
      inline: { mimeType: fileType, data: buffer.toString('base64') },
      name,
    });
  }
  return parts;
}

module.exports = { loadQuizFiles };
