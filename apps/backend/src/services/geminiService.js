'use strict';

const { getGeminiConfig, getGeminiClient } = require('../config/gemini');
const { buildSummaryPrompt } = require('../prompts/summary');
const { summaryResponseSchema } = require('../validators/summary');
const logger = require('../utils/logger');

class AiServiceError extends Error {
  constructor(message, status, code) {
    super(message);
    this.name = 'AiServiceError';
    this.status = status;
    this.code = code;
  }
}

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

async function generateQuiz(_input) {
  getGeminiConfig();
  throw new Error('Gemini quiz generation is not implemented yet.');
}

async function generateStudyPlan(_input) {
  getGeminiConfig();
  throw new Error('Gemini study-plan generation is not implemented yet.');
}

module.exports = { generateSummary, generateQuiz, generateStudyPlan, AiServiceError };