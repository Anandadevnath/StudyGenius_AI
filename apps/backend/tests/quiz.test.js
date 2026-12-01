'use strict';

const request = require('supertest');

jest.mock('../src/config/firebaseAdmin', () => ({
  getAdminAuth: jest.fn(),
}));

const { getAdminAuth } = require('../src/config/firebaseAdmin');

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

const { generateQuiz, AiServiceError } = require('../src/services/geminiService');
const createApp = require('../src/app');

describe('POST /api/ai/quiz', () => {
  const app = createApp();

  beforeEach(() => {
    jest.clearAllMocks();
    getAdminAuth.mockReturnValue({
      verifyIdToken: jest.fn().mockResolvedValue({ uid: 'user-123', email: 'test@example.com' }),
    });
  });

  const validBody = {
    topic: 'Raft Consensus',
    content: 'Raft is a consensus algorithm that uses leader election, randomized timeouts, and majority quorum to keep replicas consistent.',
    difficulty: 'medium',
    count: 3,
  };

  it('rejects without auth token (401)', async () => {
    const res = await request(app).post('/api/ai/quiz').send(validBody);
    expect(res.status).toBe(401);
  });

  it('rejects missing content (400)', async () => {
    const res = await request(app)
      .post('/api/ai/quiz')
      .set('Authorization', 'Bearer valid.token')
      .send({ topic: 'Test' });

    expect(res.status).toBe(400);
    expect(res.body.error.status).toBe(400);
  });

  it('rejects content too long (400)', async () => {
    const res = await request(app)
      .post('/api/ai/quiz')
      .set('Authorization', 'Bearer valid.token')
      .send({ content: 'x'.repeat(50001) });

    expect(res.status).toBe(400);
  });

  it('rejects invalid difficulty (400)', async () => {
    const res = await request(app)
      .post('/api/ai/quiz')
      .set('Authorization', 'Bearer valid.token')
      .send({ content: 'test', difficulty: 'impossible' });

    expect(res.status).toBe(400);
  });

  it('rejects count out of range (400)', async () => {
    const res = await request(app)
      .post('/api/ai/quiz')
      .set('Authorization', 'Bearer valid.token')
      .send({ content: 'test', count: 20 });

    expect(res.status).toBe(400);
  });

  it('returns a generated quiz (200)', async () => {
    const quiz = {
      title: 'Raft Fundamentals',
      questions: [
        {
          question: 'Why are election timeouts randomized?',
          options: ['To reduce bandwidth', 'To prevent split votes', 'To exclude Byzantine nodes', 'To slow replication'],
          correctIndex: 1,
          explanation: 'Randomized timeouts prevent simultaneous candidacy.',
        },
      ],
    };
    generateQuiz.mockResolvedValue(quiz);

    const res = await request(app)
      .post('/api/ai/quiz')
      .set('Authorization', 'Bearer valid.token')
      .send(validBody);

    expect(res.status).toBe(200);
    expect(res.body.quiz).toEqual(quiz);
  });

  it('returns 502 when service throws AI error', async () => {
    generateQuiz.mockRejectedValue(
      new AiServiceError('The AI service is unavailable. Please try again later.', 502, 'AI_UNAVAILABLE')
    );

    const res = await request(app)
      .post('/api/ai/quiz')
      .set('Authorization', 'Bearer valid.token')
      .send(validBody);

    expect(res.status).toBe(502);
    expect(res.body.error.message).toContain('AI service');
  });

  it('returns 429 when service throws rate limit error', async () => {
    generateQuiz.mockRejectedValue(
      new AiServiceError('The AI service is busy right now. Please wait a moment and try again.', 429, 'AI_RATE_LIMITED')
    );

    const res = await request(app)
      .post('/api/ai/quiz')
      .set('Authorization', 'Bearer valid.token')
      .send(validBody);

    expect(res.status).toBe(429);
  });
});
