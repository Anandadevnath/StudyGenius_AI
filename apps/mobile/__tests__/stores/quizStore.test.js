/* eslint-disable import/first */
jest.mock('../../src/services/api/quiz', () => ({
  generateQuiz: jest.fn(),
}));
jest.mock('../../src/services/quizAttempts', () => ({
  saveQuizAttempt: jest.fn(),
}));
jest.mock('../../src/services/firebase/quizAttempts', () => ({
  makeQuizAttemptId: jest.fn(() => 'attempt-fixed'),
}));

import * as quizApi from '../../src/services/api/quiz';
import { saveQuizAttempt } from '../../src/services/quizAttempts';
import { useQuizStore } from '../../src/stores/quizStore';

const quiz = {
  title: 'Cell Biology',
  questions: [
    { question: 'Cell energy?', options: ['ATP', 'DNA', 'RNA'], correctIndex: 0, explanation: 'ATP.' },
    { question: 'Cell membrane?', options: ['Lipid', 'Sugar', 'Water'], correctIndex: 0, explanation: 'Lipids.' },
  ],
};

describe('quizStore attempt history', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useQuizStore.getState().reset();
  });

  it('records selected answers and saves a completed attempt only once', async () => {
    quizApi.generateQuiz.mockResolvedValue(quiz);
    saveQuizAttempt.mockResolvedValue({ attemptId: 'attempt-fixed', pendingSync: false });

    await useQuizStore.getState().generateQuiz({ content: 'Cell notes', topic: 'Biology', difficulty: 'easy' });
    useQuizStore.getState().selectOption(0);
    useQuizStore.getState().nextQuestion();
    useQuizStore.getState().selectOption(2);

    const result = await useQuizStore.getState().saveCompletedAttempt('owner-1');
    expect(result.pendingSync).toBe(false);
    expect(saveQuizAttempt).toHaveBeenCalledWith(expect.objectContaining({
      attemptId: 'attempt-fixed',
      ownerUid: 'owner-1',
      score: 1,
      total: 2,
      topic: 'Biology',
      answers: expect.arrayContaining([
        expect.objectContaining({ questionIndex: 0, selectedAnswer: 'ATP', isCorrect: true }),
        expect.objectContaining({ questionIndex: 1, selectedAnswer: 'Water', isCorrect: false }),
      ]),
    }));
    await useQuizStore.getState().saveCompletedAttempt('owner-1');
    expect(saveQuizAttempt).toHaveBeenCalledTimes(1);
  });

  it('keeps the attempt marked for sync when the cloud is unavailable', async () => {
    quizApi.generateQuiz.mockResolvedValue(quiz);
    saveQuizAttempt.mockResolvedValue({ attemptId: 'attempt-fixed', pendingSync: true });
    await useQuizStore.getState().generateQuiz({ content: 'Cell notes' });
    useQuizStore.getState().selectOption(0);
    useQuizStore.getState().nextQuestion();
    useQuizStore.getState().selectOption(0);

    await useQuizStore.getState().saveCompletedAttempt('owner-1');
    expect(useQuizStore.getState().attemptSaveState).toBe('pending');
  });

  it('retakes the same quiz and practices only the missed questions', async () => {
    quizApi.generateQuiz.mockResolvedValue(quiz);
    await useQuizStore.getState().generateQuiz({ content: 'Cell notes' });
    useQuizStore.getState().selectOption(0);
    useQuizStore.getState().nextQuestion();
    useQuizStore.getState().selectOption(2);

    useQuizStore.getState().retryMissed();
    let state = useQuizStore.getState();
    expect(state.quiz.questions.map((q) => q.question)).toEqual(['Cell membrane?']);
    expect([state.score, state.answers.length, state.answered]).toEqual([0, 0, false]);

    useQuizStore.getState().selectOption(0);
    useQuizStore.getState().retake();
    state = useQuizStore.getState();
    expect(state.quiz.questions).toHaveLength(1);
    expect([state.score, state.answers.length, state.currentIndex]).toEqual([0, 0, 0]);
  });

  it('ignores a slow quiz response after the user cancelled', async () => {
    let finish;
    quizApi.generateQuiz.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    const pending = useQuizStore.getState().generateQuiz({ content: 'Cell notes' });
    useQuizStore.getState().reset();
    finish(quiz);
    expect(await pending).toBeNull();
    expect(useQuizStore.getState()).toMatchObject({ quiz: null, status: 'idle' });
  });

  it('retries the last request from the error screen', async () => {
    quizApi.generateQuiz.mockRejectedValueOnce(new Error('busy')).mockResolvedValueOnce(quiz);
    await expect(useQuizStore.getState().generateQuiz({ content: 'Cell notes', count: 3 })).rejects.toThrow('busy');
    await useQuizStore.getState().retryGenerate();
    expect(quizApi.generateQuiz).toHaveBeenLastCalledWith(expect.objectContaining({ content: 'Cell notes', count: 3 }));
    expect(useQuizStore.getState().status).toBe('success');
  });
});
