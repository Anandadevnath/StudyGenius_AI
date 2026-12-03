'use strict';

const request = require('supertest');

jest.mock('../src/config/firebaseAdmin', () => ({
  getAdminAuth: jest.fn(),
}));

jest.mock('../src/services/geminiService', () => ({
  generateSummary: jest.fn(),
  generateQuiz: jest.fn(),
  generateTranscription: jest.fn(),
}));

const { getAdminAuth } = require('../src/config/firebaseAdmin');
const { generateTranscription } = require('../src/services/geminiService');
const createApp = require('../src/app');

describe('POST /api/ai/transcribe', () => {
  const app = createApp();
  const audio = {
    audioBase64: 'A'.repeat(100),
    mimeType: 'audio/mp4',
    language: 'en-US',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    getAdminAuth.mockReturnValue({
      verifyIdToken: jest.fn().mockResolvedValue({ uid: 'user-123' }),
    });
  });

  it('requires a signed-in user', async () => {
    const response = await request(app).post('/api/ai/transcribe').send(audio);
    expect(response.status).toBe(401);
  });

  it('rejects unsupported audio formats', async () => {
    const response = await request(app)
      .post('/api/ai/transcribe')
      .set('Authorization', 'Bearer valid.token')
      .send({ ...audio, mimeType: 'audio/unknown' });
    expect(response.status).toBe(400);
  });

  it('returns a transcript from Gemini', async () => {
    generateTranscription.mockResolvedValue('Study notes spoken aloud.');
    const response = await request(app)
      .post('/api/ai/transcribe')
      .set('Authorization', 'Bearer valid.token')
      .send(audio);

    expect(response.status).toBe(200);
    expect(response.body.transcript).toBe('Study notes spoken aloud.');
    expect(generateTranscription).toHaveBeenCalledWith(audio);
  });
});
