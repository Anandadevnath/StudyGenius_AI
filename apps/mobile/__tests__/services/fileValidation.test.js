import {
  validateNoteFile,
  resolveMimeType,
  extensionForMimeType,
  buildNoteStoragePath,
  fileNameForTitle,
  MAX_FILE_SIZE_BYTES,
} from '../../src/services/firebase/fileValidation';

describe('validateNoteFile', () => {
  it('accepts an allowed file within the size limit', () => {
    expect(validateNoteFile({ mimeType: 'image/png', size: 1000 })).toEqual({
      valid: true,
      error: null,
    });
  });

  it('rejects a missing file', () => {
    expect(validateNoteFile(null).valid).toBe(false);
  });

  it('accepts PDF, DOCX and TXT documents', () => {
    const docx = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    expect(validateNoteFile({ mimeType: 'application/pdf', size: 1000 }).valid).toBe(true);
    expect(validateNoteFile({ mimeType: 'text/plain', size: 1000 }).valid).toBe(true);
    expect(validateNoteFile({ mimeType: docx, size: 1000 }).valid).toBe(true);
  });

  it('rejects other file types', () => {
    expect(validateNoteFile({ mimeType: 'application/zip', size: 1000 }).valid).toBe(false);
  });

  it('rejects an unsupported type', () => {
    const result = validateNoteFile({ mimeType: 'application/zip', size: 1000 });
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/Unsupported file type/);
  });

  it('rejects an empty file', () => {
    expect(validateNoteFile({ mimeType: 'image/png', size: 0 }).valid).toBe(false);
  });

  it('rejects a file over the size limit', () => {
    const result = validateNoteFile({ mimeType: 'image/png', size: MAX_FILE_SIZE_BYTES + 1 });
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/too large/);
  });
});

describe('resolveMimeType', () => {
  it('strips MIME parameters', () => {
    expect(resolveMimeType({ mimeType: 'image/png; charset=binary' })).toBe('image/png');
  });

  it('uses the filename extension when the provider reports a generic MIME type', () => {
    expect(resolveMimeType({ name: 'page.jpg', mimeType: 'application/octet-stream' })).toBe(
      'image/jpeg',
    );
  });
});

describe('extensionForMimeType', () => {
  it('maps known mime types to extensions', () => {
    expect(extensionForMimeType('image/jpeg')).toBe('jpg');
    expect(extensionForMimeType('image/webp')).toBe('webp');
  });

  it('returns null for unknown types', () => {
    expect(extensionForMimeType('application/zip')).toBeNull();
  });
});

describe('buildNoteStoragePath', () => {
  it('scopes the path under the owner uid', () => {
    expect(buildNoteStoragePath('uid-1', 'note-9', 'image/png')).toBe(
      'notes/uid-1/note-9.png',
    );
  });

  it('falls back to .bin for unknown types', () => {
    expect(buildNoteStoragePath('uid-1', 'note-9', 'application/zip')).toBe(
      'notes/uid-1/note-9.bin',
    );
  });
});

describe('fileNameForTitle', () => {
  it('uses the chosen title and keeps the source extension', () => {
    expect(fileNameForTitle('Biology lecture notes', { name: '8173231762361237.pdf' })).toBe(
      'Biology lecture notes.pdf',
    );
  });

  it('does not duplicate the original extension', () => {
    expect(fileNameForTitle('Biology notes.pdf', { mimeType: 'application/pdf' })).toBe(
      'Biology notes.pdf',
    );
  });

  it('removes path separators from the uploaded filename', () => {
    expect(fileNameForTitle('../Biology/notes', { name: 'notes.docx' })).toBe(
      '..-Biology-notes.docx',
    );
  });
});
