/**
 * services/geminiService.js — Gemini AI integration.
 *
 * Proposal ref: §5.4 (summaries), §5.5 (quizzes), §5.6 (planner), §7, §8, §14.
 *
 * Single integration point where the AI provider is called. It reads the
 * server-side key/model via config/gemini.js, builds the prompt, requests JSON
 * output, and validates the model response against a Zod schema before it can
 * reach a client. Errors are mapped to client-safe statuses.
 *
 * SECURITY: The Gemini API key lives ONLY in backend/.env. Never log prompts
 * or responses containing private study content (proposal §14).
 */

'use strict';

const { getGeminiConfig, getGeminiClient } = require('../config/gemini');
const { buildSummaryPrompt } = require('../prompts/summary');
const { summaryResponseSchema } = require('../validators/summary');
const logger = require('../utils/logger');

/** Client-safe AI error carrying an HTTP status. */
class AiServiceError extends Error {
  /**
   * @param {string} message
   * @param {number} status
   * @param {string} [code]
   */
  constructor(message, status, code) {
    super(message);
    this.name = 'AiServiceError';
    this.status = status;
    this.code = code;
  }
}

/**
 * Maps a Gemini SDK error to a client-safe AiServiceError without leaking
 * secrets or provider internals.
 * @param {unknown} error
 * @returns {AiServiceError}
 */
function mapGeminiError(error) {
  const status = Number(error && error.status) || Number(error && error.code) || 0;

  if (status === 429) {
    return new AiServiceError(
      'The AI service is busy right now. Please wait a moment and try again.',
      429,
      'AI_RATE_LIMITED',
    );
  }
  if (status === 400) {
    return new AiServiceError(
      'The AI service rejected this request. Please try different content.',
      400,
      'AI_REQUEST_REJECTED',
    );
  }

  logger.error({ status, message: error && error.message }, 'Gemini request failed');
  return new AiServiceError(
    'The AI service is unavailable. Please try again later.',
    502,
    'AI_UNAVAILABLE',
  );
}

/**
 * Parses and validates the raw Gemini text as a structured summary.
 * @param {string} text
 * @returns {object}
 * @throws {AiServiceError} on empty, non-JSON, or schema-invalid output
 */
function parseSummaryResponse(text) {
  if (!text || text.trim() === '') {
    throw new AiServiceError('The AI service returned an empty response.', 502, 'AI_EMPTY_RESPONSE');
  }

  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (_parseError) {
    logger.warn('Gemini summary output was not valid JSON');
    throw new AiServiceError('The AI service returned an unreadable response.', 502, 'AI_INVALID_RESPONSE');
  }

  const validated = summaryResponseSchema.safeParse(parsed);
  if (!validated.success) {
    const paths = validated.error.issues.map((i) => i.path.join('.'));
    logger.warn({ paths }, 'Gemini summary failed schema validation');
    throw new AiServiceError('The AI service returned a malformed summary.', 502, 'AI_SCHEMA_MISMATCH');
  }

  return validated.data;
}

/**
 * Generates a structured summary for the given study content.
 * @param {{content: string, title?: string, style?: 'concise'|'comprehensive'}} input
 * @returns {Promise<object>} validated summary object
 * @throws {AiServiceError} on provider, parse, or schema failures
 */
async function generateSummary({ content, title, style }) {
  const { model } = getGeminiConfig();
  const client = getGeminiClient();
  const prompt = buildSummaryPrompt({ content, title, style });

  let response;
  try {
    response = await client.models.generateContent({
      model,
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      config: {
        responseMimeType: 'application/json',
        temperature: 0.4,
        maxOutputTokens: 2048,
      },
    });
  } catch (error) {
    throw mapGeminiError(error);
  }

  const text = response && response.text ? response.text : '';
  return parseSummaryResponse(text);
}

/**
 * Generates a multiple-choice quiz — NOT IMPLEMENTED YET.
 * @param {{topic: string, difficulty: string}} _input
 * @throws {Error} always, until feature development implements it
 */
async function generateQuiz(_input) {
  getGeminiConfig();
  throw new Error('Gemini quiz generation is not implemented yet.');
}

/**
 * Suggests a study plan — NOT IMPLEMENTED YET.
 * @param {{topics: string[], examDate: string}} _input
 * @throws {Error} always, until feature development implements it
 */
async function generateStudyPlan(_input) {
  getGeminiConfig();
  throw new Error('Gemini study-plan generation is not implemented yet.');
}

module.exports = { generateSummary, generateQuiz, generateStudyPlan, AiServiceError };