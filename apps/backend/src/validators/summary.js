/**
 * validators/summary.js — request and AI-response schemas (zod).
 *
 * Proposal ref: §14 (validate inputs and AI response schemas on both client
 * and server), §5.5 (schema validation before displaying results).
 */

'use strict';

const z = require('zod');

const SUMMARY_CONTENT_MAX = 50000;

const summaryRequestSchema = z.object({
  title: z.string().trim().max(200, 'Title is too long.').optional(),
  content: z
    .string()
    .trim()
    .min(1, 'Study content is required.')
    .max(SUMMARY_CONTENT_MAX, `Study content is too long (max ${SUMMARY_CONTENT_MAX} characters).`),
  style: z.enum(['concise', 'comprehensive']).optional(),
});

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

module.exports = { summaryRequestSchema, summaryResponseSchema, SUMMARY_CONTENT_MAX };