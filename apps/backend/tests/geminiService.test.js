/**
 * tests/geminiService.test.js — unit tests for Gemini service.
 *
 * Proposal ref: §5.4, §14.
 */

'use strict';

// Mock @google/genai
const mockGenerateContent = jest.fn();
jest.mock('@google/genai', () => ({
  GoogleGenAI: jest.fn().mockImplementation(() => ({
    models: { generateContent: mockGenerateContent },
  })),
}));

// Mock config/gemini
jest.mock('../src/config/gemini', () => ({
  getGeminiConfig: jest.fn().mockReturnValue({ apiKey: 'test-key', model: 'gemini-2.5-flash' }),
  getGeminiClient: jest.fn().mockReturnValue({ models: { generateContent: mockGenerateContent } }),
}));

const {
  generateSummary,
  generateQuiz,
  generateTranscription,
  generateStudyPlan,
  AiServiceError,
} = require('../src/services/geminiService');

describe('geminiService.generateSummary', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const validResponse = {
    title: 'Test Summary',
    executiveSummary: 'This is a test executive summary.',
    keyPoints: [
      { n: 1, title: 'Point 1', body: 'First point body.' },
      { n: 2, title: 'Point 2', body: 'Second point body.' },
    ],
    definition: { term: 'Test Term', body: 'Definition of test term.' },
  };

  it('calls generateContent with correct prompt and returns validated summary', async () => {
    mockGenerateContent.mockResolvedValue({ text: JSON.stringify(validResponse) });

    const result = await generateSummary({
      content: 'Test study content about distributed systems.',
      title: 'Distributed Systems Notes',
      style: 'concise',
    });

    expect(mockGenerateContent).toHaveBeenCalled();
    const callArgs = mockGenerateContent.mock.calls[0][0];
    expect(callArgs.model).toBe('gemini-2.5-flash');
    expect(callArgs.contents[0].parts[0].text).toContain('Study material: "Distributed Systems Notes"');
    expect(callArgs.config.responseMimeType).toBe('application/json');

    expect(result).toEqual(validResponse);
  });

  it('throws AiServiceError on empty response', async () => {
    mockGenerateContent.mockResolvedValue({ text: '' });

    await expect(generateSummary({ content: 'test' })).rejects.toThrow(AiServiceError);
    await expect(generateSummary({ content: 'test' })).rejects.toMatchObject({
      status: 502,
      code: 'AI_EMPTY_RESPONSE',
    });
  });

  it('throws AiServiceError on non-JSON response', async () => {
    mockGenerateContent.mockResolvedValue({ text: 'not valid json' });

    await expect(generateSummary({ content: 'test' })).rejects.toThrow(AiServiceError);
    await expect(generateSummary({ content: 'test' })).rejects.toMatchObject({
      status: 502,
      code: 'AI_INVALID_RESPONSE',
    });
  });

  it('throws AiServiceError on schema-invalid response', async () => {
    const invalidResponse = { title: 'Test', executiveSummary: 'summary', keyPoints: [] }; // empty keyPoints fails min(1)
    mockGenerateContent.mockResolvedValue({ text: JSON.stringify(invalidResponse) });

    await expect(generateSummary({ content: 'test' })).rejects.toThrow(AiServiceError);
    await expect(generateSummary({ content: 'test' })).rejects.toMatchObject({
      status: 502,
      code: 'AI_SCHEMA_MISMATCH',
    });
  });

  it('maps 429 error to AI_RATE_LIMITED', async () => {
    const error = Object.assign(new Error('rate limited'), { status: 429 });
    mockGenerateContent.mockRejectedValue(error);

    await expect(generateSummary({ content: 'test' })).rejects.toThrow(AiServiceError);
    await expect(generateSummary({ content: 'test' })).rejects.toMatchObject({
      status: 429,
      code: 'AI_RATE_LIMITED',
    });
  });

  it('maps 400 error to AI_REQUEST_REJECTED', async () => {
    const error = Object.assign(new Error('bad request'), { status: 400 });
    mockGenerateContent.mockRejectedValue(error);

    await expect(generateSummary({ content: 'test' })).rejects.toThrow(AiServiceError);
    await expect(generateSummary({ content: 'test' })).rejects.toMatchObject({
      status: 400,
      code: 'AI_REQUEST_REJECTED',
    });
  });

  it('switches to the backup model after a temporary 503 and succeeds', async () => {
    mockGenerateContent
      .mockRejectedValueOnce(Object.assign(new Error('temporarily busy'), { status: 503 }))
      .mockResolvedValueOnce({ text: JSON.stringify(validResponse) });

    const result = await generateSummary({ content: 'Test study content.' });

    expect(result).toEqual(validResponse);
    expect(mockGenerateContent).toHaveBeenCalledTimes(2);
    expect(mockGenerateContent.mock.calls[1][0].model).toBe('gemini-3.5-flash-lite');
  });

  it('maps other errors to AI_UNAVAILABLE', async () => {
    const error = new Error('network failure');
    mockGenerateContent.mockRejectedValue(error);

    await expect(generateSummary({ content: 'test' })).rejects.toThrow(AiServiceError);
    await expect(generateSummary({ content: 'test' })).rejects.toMatchObject({
      status: 502,
      code: 'AI_UNAVAILABLE',
    });
  });
});

describe('geminiService.generateQuiz', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const validQuiz = {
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

  it('calls generateContent and returns a validated quiz', async () => {
    mockGenerateContent.mockResolvedValue({ text: JSON.stringify(validQuiz) });

    const result = await generateQuiz({
      content: 'Raft uses leader election and majority quorum.',
      topic: 'Raft Consensus',
      difficulty: 'medium',
      count: 3,
    });

    expect(mockGenerateContent).toHaveBeenCalled();
    const callArgs = mockGenerateContent.mock.calls[0][0];
    expect(callArgs.contents[0].parts[0].text).toContain('Topic: "Raft Consensus"');
    expect(callArgs.config.responseMimeType).toBe('application/json');

    expect(result).toEqual(validQuiz);
  });

  it('throws AiServiceError on schema-invalid quiz (missing explanation)', async () => {
    const invalid = {
      title: 'T',
      questions: [
        {
          question: 'Q?',
          options: ['a', 'b', 'c'],
          correctIndex: 0,
        },
      ],
    };
    mockGenerateContent.mockResolvedValue({ text: JSON.stringify(invalid) });

    await expect(generateQuiz({ content: 'test' })).rejects.toThrow(AiServiceError);
    await expect(generateQuiz({ content: 'test' })).rejects.toMatchObject({
      status: 502,
      code: 'AI_SCHEMA_MISMATCH',
    });
  });
});

describe('geminiService.generateTranscription', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('sends the recording to Gemini and returns the spoken text', async () => {
    mockGenerateContent.mockResolvedValue({ text: 'A plant cell contains chloroplasts.' });

    const transcript = await generateTranscription({
      audioBase64: 'YXVkaW8=',
      mimeType: 'audio/mp4',
      language: 'en-US',
    });

    const args = mockGenerateContent.mock.calls[0][0];
    expect(args.config.responseMimeType).toBe('text/plain');
    expect(args.contents[0].parts[1].inlineData).toEqual({
      mimeType: 'audio/mp4',
      data: 'YXVkaW8=',
    });
    expect(transcript).toBe('A plant cell contains chloroplasts.');
  });

  it('returns a helpful error when the audio has no speech', async () => {
    mockGenerateContent.mockResolvedValue({ text: '' });

    await expect(generateTranscription({
      audioBase64: 'YXVkaW8=',
      mimeType: 'audio/mp4',
    })).rejects.toMatchObject({ status: 422, code: 'NO_SPEECH' });
  });
});

describe('geminiService.generateStudyPlan', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const input = {
    topics: ['Cell structure', 'Genetics'],
    startDate: '2026-12-04',
    examDate: '2026-12-10',
    availableMinutesPerDay: 90,
  };
  const plan = {
    sessions: [
      { date: '2026-12-05', title: 'Review organelles', topic: 'Cell structure', durationMinutes: 45 },
      { date: '2026-12-06', title: 'Practice inheritance patterns', topic: 'Genetics', durationMinutes: 60 },
    ],
  };

  it('returns a validated plan that stays within the requested schedule', async () => {
    mockGenerateContent.mockResolvedValue({ text: JSON.stringify(plan) });
    await expect(generateStudyPlan(input)).resolves.toEqual(plan);
    expect(mockGenerateContent.mock.calls[0][0].contents[0].parts[0].text).toContain(input.examDate);
  });

  it('rejects sessions outside the requested exam window', async () => {
    mockGenerateContent.mockResolvedValue({
      text: JSON.stringify({ sessions: [{ ...plan.sessions[0], date: '2026-12-11' }, plan.sessions[1]] }),
    });
    await expect(generateStudyPlan(input)).rejects.toMatchObject({ code: 'AI_PLAN_OUT_OF_SCOPE' });
  });

  it('rejects daily study time above the user limit', async () => {
    mockGenerateContent.mockResolvedValue({
      text: JSON.stringify({ sessions: [
        plan.sessions[0],
        { ...plan.sessions[1], date: plan.sessions[0].date, durationMinutes: 60 },
      ] }),
    });
    await expect(generateStudyPlan(input)).rejects.toMatchObject({ code: 'AI_PLAN_OVER_DAILY_LIMIT' });
  });
});
