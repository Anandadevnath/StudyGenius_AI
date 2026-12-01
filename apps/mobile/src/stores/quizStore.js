import { create } from 'zustand';

import * as quizApi from '../services/api/quiz';

export const useQuizStore = create((set, get) => ({
  quiz: null,
  title: '',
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
      set({
        quiz,
        title: quiz.title || 'AI Quiz',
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
    const { quiz, currentIndex, answered, selectedIndex, score } = get();
    if (!quiz || answered || selectedIndex != null) {
      return;
    }
    const current = quiz.questions[currentIndex];
    const isCorrect = index === current.correctIndex;
    set({
      selectedIndex: index,
      answered: true,
      score: isCorrect ? score + 1 : score,
    });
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
