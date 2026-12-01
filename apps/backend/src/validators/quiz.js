'use strict';

const z = require('zod');

const QUIZ_CONTENT_MAX = 50000;
const QUIZ_TOPIC_MAX = 200;
const QUIZ_MAX_QUESTIONS = 10;
const QUIZ_MAX_FILES = 5;

const quizFileSchema = z.object({
  url: z.string().url().max(2048),
  fileType: z.string().max(100),
  name: z.string().max(300).optional(),
});

const quizRequestSchema = z
  .object({
    topic: z.string().trim().max(QUIZ_TOPIC_MAX, 'Topic is too long.').optional(),
    content: z
      .string()
      .trim()
      .max(QUIZ_CONTENT_MAX, `Study content is too long (max ${QUIZ_CONTENT_MAX} characters).`)
      .optional(),
    files: z.array(quizFileSchema).max(QUIZ_MAX_FILES).optional(),
    difficulty: z.enum(['easy', 'medium', 'hard']).optional(),
    count: z.number().int().min(1).max(QUIZ_MAX_QUESTIONS).optional(),
  })
  .refine(
    (data) => (data.content && data.content.length > 0) || (data.files && data.files.length > 0),
    { message: 'Provide study content or at least one file.', path: ['content'] },
  );

const questionSchema = z.object({
  question: z.string().min(1),
  options: z.array(z.string().min(1)).min(3).max(6),
  correctIndex: z.number().int().min(0),
  explanation: z.string().min(1),
});

const quizResponseSchema = z.object({
  title: z.string().min(1),
  questions: z.array(questionSchema).min(1).max(QUIZ_MAX_QUESTIONS),
});

module.exports = {
  quizRequestSchema,
  quizResponseSchema,
  QUIZ_CONTENT_MAX,
  QUIZ_TOPIC_MAX,
  QUIZ_MAX_QUESTIONS,
};
