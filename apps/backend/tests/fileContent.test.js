'use strict';

const { loadQuizFiles } = require('../src/services/fileContent');

describe('loadQuizFiles', () => {
  afterEach(() => {
    delete global.fetch;
  });

  it('rejects URLs outside Firebase Storage without fetching', async () => {
    global.fetch = jest.fn();
    await expect(
      loadQuizFiles([{ url: 'http://169.254.169.254/latest', fileType: 'text/plain' }]),
    ).rejects.toMatchObject({ code: 'FILE_INVALID' });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('reads a text file from Firebase Storage', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      headers: { get: () => null },
      arrayBuffer: async () => Buffer.from('hello notes'),
    });
    const parts = await loadQuizFiles([
      { url: 'https://firebasestorage.googleapis.com/v0/b/x/o/a.txt', fileType: 'text/plain', name: 'a.txt' },
    ]);
    expect(parts).toEqual([{ text: 'hello notes', name: 'a.txt' }]);
  });
});
