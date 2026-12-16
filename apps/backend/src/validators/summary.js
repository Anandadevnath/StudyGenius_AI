'use strict';

const z = require('zod');
const { quizFileSchema, QUIZ_MAX_FILES } = require('./quiz');

const SUMMARY_CONTENT_MAX = 50000;

const summaryRequestSchema = z
  .object({
    title: z.string().trim().max(200, 'Title is too long.').optional(),
    content: z
      .string()
      .trim()
      .max(SUMMARY_CONTENT_MAX, `Study content is too long (max ${SUMMARY_CONTENT_MAX} characters).`)
      .optional(),
    files: z.array(quizFileSchema).max(QUIZ_MAX_FILES).optional(),
    style: z.enum(['concise', 'comprehensive']).optional(),
  })
  .refine(
    (data) => (data.content && data.content.length > 0) || (data.files && data.files.length > 0),
    { message: 'Study content is required.', path: ['content'] },
  );

const keyPointSchema = z.object({
  n: z.number().int().positive(),
  title: z.string().min(1),
  body: z.string().min(1),
  chips: z.array(z.string()).max(8).optional(),
  formula: z.string().optional(),
});

const summaryResponseSchema = z.object({
  title: z.string().min(1),
  executiveSummary: z.string().min(1),
  keyPoints: z.array(keyPointSchema).min(1).max(12),
  definition: z.object({ term: z.string().min(1), body: z.string().min(1) }).optional(),
});

module.exports = { summaryRequestSchema, summaryResponseSchema };
