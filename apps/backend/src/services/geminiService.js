'use strict';

const { getGeminiConfig, getGeminiClient } = require('../config/gemini');
const { buildSummaryPrompt } = require('../prompts/summary');
const { buildQuizPrompt } = require('../prompts/quiz');
const { summaryResponseSchema } = require('../validators/summary');
const { quizResponseSchema } = require('../validators/quiz');
const { loadQuizFiles } = require('./fileContent');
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

function parseJsonResponse(text, schema, label) {
  if (!text || text.trim() === '') {
    throw new AiServiceError(
      'The AI service returned an empty response.',
      502,
      'AI_EMPTY_RESPONSE',
    );
  }

  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    logger.warn(`Gemini ${label} output was not valid JSON`);
    throw new AiServiceError(
      'The AI service returned an unreadable response.',
      502,
      'AI_INVALID_RESPONSE',
    );
  }

  const validated = schema.safeParse(parsed);
  if (!validated.success) {
    const paths = validated.error.issues.map((i) => i.path.join('.'));
    logger.warn({ paths }, `Gemini ${label} failed schema validation`);
    throw new AiServiceError(
      'The AI service returned a malformed response.',
      502,
      'AI_SCHEMA_MISMATCH',
    );
  }

  return validated.data;
}

function parseSummaryResponse(text) {
  return parseJsonResponse(text, summaryResponseSchema, 'summary');
}

function parseQuizResponse(text) {
  return parseJsonResponse(text, quizResponseSchema, 'quiz');
}

async function callGemini(parts, temperature = 0.4, maxOutputTokens = 2048) {
  const { model } = getGeminiConfig();
  const client = getGeminiClient();

  let response;
  try {
    response = await client.models.generateContent({
      model,
      contents: [{ role: 'user', parts }],
      config: {
        responseMimeType: 'application/json',
        temperature,
        maxOutputTokens,
      },
    });
  } catch (error) {
    throw mapGeminiError(error);
  }

  return response && response.text ? response.text : '';
}

async function generateSummary({ content, title, style }) {
  const prompt = buildSummaryPrompt({ content, title, style });
  return parseSummaryResponse(await callGemini([{ text: prompt }]));
}

async function generateQuiz({ content, files, topic, difficulty = 'medium', count = 5 }) {
  const promptParts = [{ text: buildQuizPrompt({ topic, difficulty, count }) }];

  if (content && content.trim()) {
    promptParts.push({ text: `Study material:\n${content.trim()}` });
  }

  if (files && files.length) {
    const fileParts = await loadQuizFiles(files);
    for (const part of fileParts) {
      if (part.text != null) {
        promptParts.push({ text: `Attached file "${part.name || 'Study file'}":\n${part.text}` });
      } else if (part.inline) {
        promptParts.push({
          inlineData: { mimeType: part.inline.mimeType, data: part.inline.data },
        });
      }
    }
  }

  return parseQuizResponse(await callGemini(promptParts, 0.7, 4096));
}

async function generateStudyPlan(_input) {
  getGeminiConfig();
  throw new Error('Gemini study-plan generation is not implemented yet.');
}

module.exports = { generateSummary, generateQuiz, generateStudyPlan, AiServiceError };
