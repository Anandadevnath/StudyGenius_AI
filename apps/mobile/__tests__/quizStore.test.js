import { apiRequest } from '../src/services/api/client';
import {
  validateQuizInput,
  validateQuizResponse,
  QUIZ_CONTENT_MAX,
} from '../src/services/api/quiz';
import { useQuizStore } from '../src/stores/quizStore';

jest.mock('../src/services/api/client', () => ({
  apiRequest: jest.fn(),
  ApiError: class ApiError extends Error {
    constructor(message, status, code) {
      super(message);
      this.name = 'ApiError';
      this.status = status;
      this.code = code;
    }
  },
}));

const validQuiz = {
  title: 'Raft Fundamentals',
  questions: [
    {
      question: 'Why are election timeouts randomized?',
      options: ['To reduce bandwidth', 'To prevent split votes', 'To exclude Byzantine nodes', 'To slow replication'],
      correctIndex: 1,
      explanation: 'Randomized timeouts prevent simultaneous candidacy.',
    },
    {
      question: 'What quorum commits entries?',
      options: ['A single node', 'A majority', 'All nodes', 'The leader only'],
      correctIndex: 1,
      explanation: 'A majority quorum (N/2 + 1) commits entries.',
    },
  ],
};

describe('quiz validation', () => {
  it('rejects empty content', () => {
    expect(validateQuizInput({ content: '   ' }).valid).toBe(false);
  });

  it('rejects content exceeding max length', () => {
    expect(validateQuizInput({ content: 'a'.repeat(QUIZ_CONTENT_MAX + 1) }).valid).toBe(false);
  });

  it('rejects invalid difficulty and count', () => {
    expect(validateQuizInput({ content: 'x', difficulty: 'impossible' }).valid).toBe(false);
    expect(validateQuizInput({ content: 'x', count: 0 }).valid).toBe(false);
    expect(validateQuizInput({ content: 'x', count: 11 }).valid).toBe(false);
  });

  it('accepts valid input', () => {
    expect(
      validateQuizInput({ content: 'Raft notes', topic: 'Raft', difficulty: 'medium', count: 5 }),
    ).toEqual({ valid: true });
  });

  it('rejects malformed AI quiz response', () => {
    expect(() => validateQuizResponse(null)).toThrow();
    expect(() => validateQuizResponse({ title: 'T', questions: [] })).toThrow();
    expect(() =>
      validateQuizResponse({ title: 'T', questions: [{ question: 'Q?', options: ['a'], correctIndex: 0 }] }),
    ).toThrow();
  });

  it('accepts valid AI quiz response', () => {
    expect(validateQuizResponse(validQuiz)).toEqual(validQuiz);
  });
});

describe('useQuizStore', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useQuizStore.setState({
      quiz: null,
      title: '',
      status: 'idle',
      error: null,
      currentIndex: 0,
      selectedIndex: null,
      answered: false,
      score: 0,
      lastInput: null,
    });
  });

  it('generates and stores a valid quiz', async () => {
    apiRequest.mockResolvedValueOnce({ quiz: validQuiz });

    const result = await useQuizStore
      .getState()
      .generateQuiz({ content: 'Raft notes', topic: 'Raft', difficulty: 'medium', count: 2 });

    expect(result).toEqual(validQuiz);
    expect(useQuizStore.getState().status).toBe('success');
    expect(useQuizStore.getState().quiz).toEqual(validQuiz);
    expect(useQuizStore.getState().currentIndex).toBe(0);
    expect(useQuizStore.getState().score).toBe(0);
  });

  it('sets error state on failure', async () => {
    apiRequest.mockRejectedValueOnce(new Error('Network error'));

    await expect(
      useQuizStore.getState().generateQuiz({ content: 'Raft notes' }),
    ).rejects.toThrow('Network error');

    expect(useQuizStore.getState().status).toBe('error');
    expect(useQuizStore.getState().error).toBe('Network error');
  });

  it('tracks answers, scoring, and advances through questions', async () => {
    apiRequest.mockResolvedValueOnce({ quiz: validQuiz });
    await useQuizStore.getState().generateQuiz({ content: 'Raft notes' });

    // Wrong answer first: correctIndex is 1, pick 0.
    useQuizStore.getState().selectOption(0);
    expect(useQuizStore.getState().answered).toBe(true);
    expect(useQuizStore.getState().score).toBe(0);
    expect(useQuizStore.getState().selectedIndex).toBe(0);

    // Advancing does nothing until answered, then moves on.
    useQuizStore.getState().nextQuestion();
    expect(useQuizStore.getState().currentIndex).toBe(1);
    expect(useQuizStore.getState().answered).toBe(false);

    // Correct answer second: correctIndex is 1.
    useQuizStore.getState().selectOption(1);
    expect(useQuizStore.getState().score).toBe(1);

    // Last question: answered + isLast triggers the finished state in the UI.
    useQuizStore.getState().nextQuestion();
    expect(useQuizStore.getState().currentIndex).toBe(1);
  });

  it('does not accept a second selection after answering', async () => {
    apiRequest.mockResolvedValueOnce({ quiz: validQuiz });
    await useQuizStore.getState().generateQuiz({ content: 'Raft notes' });

    useQuizStore.getState().selectOption(1);
    const scoreAfterFirst = useQuizStore.getState().score;
    useQuizStore.getState().selectOption(0);
    expect(useQuizStore.getState().score).toBe(scoreAfterFirst);
    expect(useQuizStore.getState().selectedIndex).toBe(1);
  });

  it('resets to the input state', async () => {
    apiRequest.mockResolvedValueOnce({ quiz: validQuiz });
    await useQuizStore.getState().generateQuiz({ content: 'Raft notes' });

    useQuizStore.getState().reset();
    const state = useQuizStore.getState();
    expect(state.quiz).toBeNull();
    expect(state.status).toBe('idle');
    expect(state.score).toBe(0);
    expect(state.currentIndex).toBe(0);
  });
});
