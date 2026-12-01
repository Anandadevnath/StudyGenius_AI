'use strict';

const logger = require('../utils/logger');

const MAX_QUIZ_FILES = 5;
const MAX_INLINE_FILE_BYTES = 20 * 1024 * 1024;
const TEXT_MAX_CHARS = 50000;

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

function detectFileType(file) {
  const mime = (file && file.fileType ? file.fileType : '').toLowerCase();
  if (QUIZ_TEXT_TYPES.has(mime)) {
    return 'text/plain';
  }
  if (QUIZ_INLINE_TYPES.has(mime)) {
    return mime;
  }
  const ext = (file && file.name ? file.name : '').toLowerCase().split('.').pop();
  const extMap = {
    pdf: 'application/pdf',
    txt: 'text/plain',
    doc: null,
    docx: null,
    md: null,
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
  };
  const mapped = ext ? extMap[ext] : null;
  if (mapped) {
    return mapped;
  }
  return mime || null;
}

async function fetchText(url) {
  let res;
  try {
    res = await fetch(url);
  } catch (err) {
    logger.error({ url, message: err && err.message }, 'Quiz file text fetch failed');
    throw new FileContentError(
      'Could not download the selected study file.',
      502,
      'FILE_FETCH_FAILED',
    );
  }
  if (!res.ok) {
    throw new FileContentError(
      'Could not download the selected study file.',
      502,
      'FILE_FETCH_FAILED',
    );
  }
  const text = await res.text();
  return text;
}

async function fetchFileBuffer(url) {
  let res;
  try {
    res = await fetch(url);
  } catch (err) {
    logger.error({ url, message: err && err.message }, 'Quiz file fetch failed');
    throw new FileContentError(
      'Could not download the selected study file.',
      502,
      'FILE_FETCH_FAILED',
    );
  }
  if (!res.ok) {
    throw new FileContentError(
      'Could not download the selected study file.',
      502,
      'FILE_FETCH_FAILED',
    );
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.length === 0) {
    throw new FileContentError('The selected study file was empty.', 422, 'FILE_EMPTY');
  }
  if (buffer.length > MAX_INLINE_FILE_BYTES) {
    throw new FileContentError(
      'The selected file is too large for quiz generation (max 20 MB).',
      422,
      'FILE_TOO_LARGE',
    );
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
    const max = fileType === 'text/plain' ? TEXT_MAX_CHARS : MAX_INLINE_FILE_BYTES;

    if (!url) {
      throw new FileContentError('Each selected file needs a download URL.', 400, 'FILE_INVALID');
    }

    if (fileType === 'text/plain') {
      const text = (await fetchText(url)).slice(0, max);
      if (!text.trim()) {
        throw new FileContentError('The selected text file was empty.', 422, 'FILE_EMPTY');
      }
      parts.push({ text, name });
      continue;
    }

    if (!fileType) {
      throw new FileContentError(
        `"${name}" is not supported for quiz generation yet. Use PDF, TXT, JPG, or PNG.`,
        400,
        'FILE_UNSUPPORTED',
      );
    }

    const buffer = await fetchFileBuffer(url);
    parts.push({
      inline: { mimeType: fileType, data: buffer.toString('base64') },
      name,
    });
  }
  return parts;
}

module.exports = {
  loadQuizFiles,
  detectFileType,
  MAX_QUIZ_FILES,
  MAX_INLINE_FILE_BYTES,
  FileContentError,
};
