'use strict';

const logger = require('../utils/logger');
const { HttpError } = require('../utils/errors');

const MAX_INLINE_FILE_BYTES = 20 * 1024 * 1024;
const TEXT_MAX_CHARS = 50000;
const TEXT_MAX_BYTES = 200 * 1024;

const DOCX_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const QUIZ_TEXT_TYPES = new Set(['text/plain']);
const QUIZ_INLINE_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const ALLOWED_HOSTS = new Set(['res.cloudinary.com']);

const EXT_TYPES = {
  pdf: 'application/pdf',
  txt: 'text/plain',
  docx: DOCX_TYPE,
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
  if (mime === DOCX_TYPE || QUIZ_INLINE_TYPES.has(mime)) {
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
    throw new HttpError('Study files must be uploaded through the app.', 400, 'FILE_INVALID');
  }
}

async function fetchBytes(url, maxBytes, tooLargeMessage) {
  assertAllowedUrl(url);
  const fetchFailed = () =>
    new HttpError('Could not download the selected study file.', 502, 'FILE_FETCH_FAILED');
  let res;
  try {
    res = await fetch(url, { redirect: 'error' });
  } catch (err) {
    logger.error({ message: err && err.message }, 'Quiz file fetch failed');
    throw fetchFailed();
  }
  if (!res.ok) {
    logger.error({ status: res.status, host: new URL(url).hostname }, 'Quiz file download rejected');
    throw fetchFailed();
  }
  const declared = Number(res.headers.get('content-length')) || 0;
  const buffer = declared > maxBytes ? null : Buffer.from(await res.arrayBuffer());
  if (!buffer || buffer.length > maxBytes) {
    throw new HttpError(tooLargeMessage, 422, 'FILE_TOO_LARGE');
  }
  if (buffer.length === 0) {
    throw new HttpError('The selected study file was empty.', 422, 'FILE_EMPTY');
  }
  return buffer;
}

async function loadQuizFiles(files) {
  const parts = [];
  for (const file of files) {
    const url = file && file.url ? file.url : file && file.downloadUrl;
    const name = (file && file.name) || (file && file.title) || 'Study file';
    const fileType = detectFileType(file);

    if (!url) {
      throw new HttpError('Each selected file needs a download URL.', 400, 'FILE_INVALID');
    }

    if (fileType === 'text/plain') {
      const buffer = await fetchBytes(
        url,
        TEXT_MAX_BYTES,
        'The selected text file is too large (max 200 KB).',
      );
      parts.push({ text: buffer.toString('utf8').slice(0, TEXT_MAX_CHARS), name });
      continue;
    }

    if (fileType === DOCX_TYPE) {
      const buffer = await fetchBytes(url, MAX_INLINE_FILE_BYTES, 'The selected Word file is too large (max 20 MB).');
      let text = '';
      try {
        text = (await require('mammoth').extractRawText({ buffer })).value.trim();
      } catch {
        throw new HttpError(`"${name}" could not be read as a Word document.`, 422, 'FILE_UNREADABLE');
      }
      if (!text) {
        throw new HttpError(`"${name}" has no readable text.`, 422, 'FILE_EMPTY');
      }
      parts.push({ text: text.slice(0, TEXT_MAX_CHARS), name });
      continue;
    }

    if (!fileType) {
      throw new HttpError(
        `"${name}" is not supported for quiz generation yet. Use PDF, DOCX, TXT, JPG, or PNG.`,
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
