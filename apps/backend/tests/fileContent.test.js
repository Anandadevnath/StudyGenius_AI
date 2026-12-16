'use strict';

jest.mock('mammoth', () => ({ extractRawText: jest.fn(async () => ({ value: '  Word notes  ' })) }));

const { loadQuizFiles } = require('../src/services/fileContent');

describe('loadQuizFiles', () => {
  afterEach(() => {
    delete global.fetch;
  });

  it('rejects URLs outside Cloudinary without fetching', async () => {
    global.fetch = jest.fn();
    await expect(
      loadQuizFiles([{ url: 'http://169.254.169.254/latest', fileType: 'text/plain' }]),
    ).rejects.toMatchObject({ code: 'FILE_INVALID' });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('reads a text file from Cloudinary', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      headers: { get: () => null },
      arrayBuffer: async () => Buffer.from('hello notes'),
    });
    const parts = await loadQuizFiles([
      { url: 'https://res.cloudinary.com/demo/raw/upload/a.txt', fileType: 'text/plain', name: 'a.txt' },
    ]);
    expect(parts).toEqual([{ text: 'hello notes', name: 'a.txt' }]);
  });

  it('extracts text from a Word file', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      headers: { get: () => null },
      arrayBuffer: async () => Buffer.from('zip bytes'),
    });
    const parts = await loadQuizFiles([
      {
        url: 'https://res.cloudinary.com/demo/raw/upload/b',
        fileType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        name: 'b.docx',
      },
    ]);
    expect(parts).toEqual([{ text: 'Word notes', name: 'b.docx' }]);
  });
});
