import { apiRequest } from './client';

export const QUIZ_CONTENT_MAX = 50000;
export const QUIZ_TOPIC_MAX = 200;
export const QUIZ_MAX_QUESTIONS = 10;
export const QUIZ_MAX_FILES = 5;

export function validateQuizInput({ content, topic, difficulty, count, files }) {
  const trimmed = typeof content === 'string' ? content.trim() : '';
  const hasFiles = Array.isArray(files) && files.length > 0;
  if (!trimmed && !hasFiles) {
    return {
      valid: false,
      error: 'Please enter study material or select a file to build a quiz from.',
    };
  }
  if (trimmed.length > QUIZ_CONTENT_MAX) {
    return {
      valid: false,
      error: `Study content is too long (max ${QUIZ_CONTENT_MAX.toLocaleString()} characters).`,
    };
  }
  if (hasFiles && files.length > QUIZ_MAX_FILES) {
    return { valid: false, error: `Too many files selected (max ${QUIZ_MAX_FILES}).` };
  }
  if (difficulty && !['easy', 'medium', 'hard'].includes(difficulty)) {
    return { valid: false, error: 'Difficulty must be easy, medium, or hard.' };
  }
  if (count != null && (count < 1 || count > QUIZ_MAX_QUESTIONS)) {
    return { valid: false, error: `Question count must be between 1 and ${QUIZ_MAX_QUESTIONS}.` };
  }
  return { valid: true };
}

export function validateQuizResponse(quiz) {
  if (!quiz || typeof quiz !== 'object') {
    throw new Error('The AI service returned an empty quiz.');
  }
  if (!Array.isArray(quiz.questions) || quiz.questions.length === 0) {
    throw new Error('The AI quiz did not include any questions.');
  }
  for (const q of quiz.questions) {
    if (!q || typeof q.question !== 'string' || !Array.isArray(q.options) || q.options.length < 2) {
      throw new Error('The AI quiz contained a malformed question.');
    }
    if (
      typeof q.correctIndex !== 'number' ||
      q.correctIndex < 0 ||
      q.correctIndex >= q.options.length
    ) {
      throw new Error('The AI quiz contained a question with an invalid answer.');
    }
  }
  return quiz;
}

export async function generateQuiz({ content, files, topic, difficulty = 'medium', count = 5 }) {
  const check = validateQuizInput({ content, topic, difficulty, count, files });
  if (!check.valid) {
    throw new Error(check.error);
  }

  const data = await apiRequest({
    path: '/api/ai/quiz',
    method: 'POST',
    body: {
      content: content?.trim() || undefined,
      files,
      topic: topic?.trim() || undefined,
      difficulty,
      count,
    },
  });

  return validateQuizResponse(data?.quiz);
}

export default {
  generateQuiz,
  validateQuizInput,
  validateQuizResponse,
  QUIZ_CONTENT_MAX,
  QUIZ_TOPIC_MAX,
  QUIZ_MAX_QUESTIONS,
};
