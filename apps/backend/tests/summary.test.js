/**
 * tests/summary.test.js — AI summary endpoint tests.
 *
 * Proposal ref: §5.4, §8, §14.
 */

'use strict';

const request = require('supertest');

// Mock Firebase Admin before importing app
jest.mock('../src/config/firebaseAdmin', () => ({
  getAdminAuth: jest.fn(),
}));

const { getAdminAuth } = require('../src/config/firebaseAdmin');

// Mock geminiService before importing app
jest.mock('../src/services/geminiService', () => ({
  generateSummary: jest.fn(),
  generateQuiz: jest.fn(),
  generateStudyPlan: jest.fn(),
  AiServiceError: class extends Error {
    constructor(message, status, code) {
      super(message);
      this.name = 'AiServiceError';
      this.status = status;
      this.code = code;
    }
  },
}));

const { generateSummary, AiServiceError } = require('../src/services/geminiService');
const createApp = require('../src/app');

describe('POST /api/ai/summary', () => {
  const app = createApp();

  beforeEach(() => {
    jest.clearAllMocks();
    getAdminAuth.mockReturnValue({
      verifyIdToken: jest.fn().mockResolvedValue({ uid: 'user-123', email: 'test@example.com' }),
    });
  });

  const validBody = {
    title: 'Test Notes',
    content: 'This is a test study material about distributed systems. Raft is a consensus algorithm that ensures consistency across nodes. It uses leader election and log replication.',
    style: 'concise',
  };

  it('rejects without auth token (401)', async () => {
    const res = await request(app)
      .post('/api/ai/summary')
      .send(validBody);
    expect(res.status).toBe(401);
  });

  it('rejects with invalid token (401)', async () => {
    getAdminAuth.mockReturnValue({
      verifyIdToken: jest.fn().mockRejectedValue(Object.assign(new Error('expired'), { code: 'auth/id-token-expired' })),
    });

    const res = await request(app)
      .post('/api/ai/summary')
      .set('Authorization', 'Bearer invalid.token')
      .send(validBody);

    expect(res.status).toBe(401);
  });

  it('rejects missing content (400)', async () => {
    const res = await request(app)
      .post('/api/ai/summary')
      .set('Authorization', 'Bearer valid.token')
      .send({ title: 'Test' });

    expect(res.status).toBe(400);
    expect(res.body.error.status).toBe(400);
  });

  it('rejects content too long (400)', async () => {
    const longContent = 'x'.repeat(50001);
    const res = await request(app)
      .post('/api/ai/summary')
      .set('Authorization', 'Bearer valid.token')
      .send({ content: longContent });

    expect(res.status).toBe(400);
    expect(res.body.error.status).toBe(400);
  });

  it('rejects invalid style (400)', async () => {
    const res = await request(app)
      .post('/api/ai/summary')
      .set('Authorization', 'Bearer valid.token')
      .send({ content: 'test', style: 'invalid' });

    expect(res.status).toBe(400);
  });

  it('returns 502 when service throws AI error', async () => {
    generateSummary.mockRejectedValue(
      new AiServiceError('The AI service is unavailable. Please try again later.', 502, 'AI_UNAVAILABLE')
    );

    const res = await request(app)
      .post('/api/ai/summary')
      .set('Authorization', 'Bearer valid.token')
      .send(validBody);

    expect(res.status).toBe(502);
    expect(res.body.error.message).toContain('AI service');
  });

  it('returns 429 when service throws rate limit error', async () => {
    generateSummary.mockRejectedValue(
      new AiServiceError('The AI service is busy right now. Please wait a moment and try again.', 429, 'AI_RATE_LIMITED')
    );

    const res = await request(app)
      .post('/api/ai/summary')
      .set('Authorization', 'Bearer valid.token')
      .send(validBody);

    expect(res.status).toBe(429);
  });
});