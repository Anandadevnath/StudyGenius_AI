import { create } from 'zustand';

import * as quizApi from '../services/api/quiz';
import { saveQuizAttempt as persistQuizAttempt } from '../services/quizAttempts';
import { makeQuizAttemptId } from '../services/firebase/quizAttempts';

export const useQuizStore = create((set, get) => ({
  quiz: null,
  title: '',
  quizRunId: null,
  answers: [],
  attemptSaveState: 'idle',
  savedAttempt: null,
  status: 'idle', // idle | loading | success | error
  error: null,
  currentIndex: 0,
  selectedIndex: null,
  answered: false,
  score: 0,
  lastInput: null,

  generateQuiz: async ({ content, files, topic, difficulty = 'medium', count = 5 }) => {
    set({
      status: 'loading',
      error: null,
      lastInput: { content, files, topic, difficulty, count },
    });
    try {
      const quiz = await quizApi.generateQuiz({ content, files, topic, difficulty, count });
      const quizRunId = makeQuizAttemptId();
      set({
        quiz,
        title: quiz.title || 'AI Quiz',
        quizRunId,
        answers: [],
        attemptSaveState: 'idle',
        savedAttempt: null,
        status: 'success',
        currentIndex: 0,
        selectedIndex: null,
        answered: false,
        score: 0,
        error: null,
      });
      return quiz;
    } catch (error) {
      set({
        error: error?.message || 'Failed to generate quiz. Please try again.',
        status: 'error',
      });
      throw error;
    }
  },

  selectOption: (index) => {
    const { quiz, currentIndex, answered, selectedIndex, score, answers } = get();
    if (!quiz || answered || selectedIndex != null) {
      return;
    }
    const current = quiz.questions[currentIndex];
    const isCorrect = index === current.correctIndex;
    set({
      selectedIndex: index,
      answered: true,
      score: isCorrect ? score + 1 : score,
      answers: [...answers, {
        questionIndex: currentIndex,
        question: current.question,
        selectedIndex: index,
        selectedAnswer: current.options[index],
        correctIndex: current.correctIndex,
        correctAnswer: current.options[current.correctIndex],
        isCorrect,
      }],
    });
  },

  saveCompletedAttempt: async (ownerUid) => {
    const state = get();
    if (!ownerUid) throw new Error('Sign in to save your quiz result.');
    if (!state.quiz || state.answers.length !== state.quiz.questions.length) {
      throw new Error('Finish the quiz before saving your result.');
    }
    if (state.attemptSaveState === 'saved' || state.attemptSaveState === 'pending') {
      return state.savedAttempt;
    }
    if (state.attemptSaveState === 'saving') return null;

    set({ attemptSaveState: 'saving' });
    try {
      const attempt = await persistQuizAttempt({
        attemptId: state.quizRunId,
        quizId: state.quizRunId,
        ownerUid,
        title: state.title || state.quiz.title,
        topic: state.lastInput?.topic || state.title || state.quiz.title,
        difficulty: state.lastInput?.difficulty || 'medium',
        score: state.score,
        total: state.quiz.questions.length,
        answers: state.answers,
      });
      const attemptSaveState = attempt.pendingSync ? 'pending' : 'saved';
      set({ attemptSaveState, savedAttempt: attempt });
      return attempt;
    } catch (error) {
      set({ attemptSaveState: 'error' });
      throw error;
    }
  },

  nextQuestion: () => {
    const { quiz, currentIndex } = get();
    if (!quiz) {
      return;
    }
    if (currentIndex + 1 < quiz.questions.length) {
      set({ currentIndex: currentIndex + 1, selectedIndex: null, answered: false });
    }
  },

  reset: () => {
    set({
      quiz: null,
      title: '',
      quizRunId: null,
      answers: [],
      attemptSaveState: 'idle',
      savedAttempt: null,
      status: 'idle',
      error: null,
      currentIndex: 0,
      selectedIndex: null,
      answered: false,
      score: 0,
      lastInput: null,
    });
  },
}));

export default useQuizStore;
