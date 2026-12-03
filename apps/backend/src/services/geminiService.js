'use strict';

const { getGeminiConfig, getGeminiClient } = require('../config/gemini');
const { buildSummaryPrompt } = require('../prompts/summary');
const { buildQuizPrompt } = require('../prompts/quiz');
const { buildStudyPlanPrompt } = require('../prompts/studyPlan');
const { summaryResponseSchema } = require('../validators/summary');
const { quizResponseSchema } = require('../validators/quiz');
const { studyPlanResponseSchema } = require('../validators/studyPlan');
const { loadQuizFiles } = require('./fileContent');
const logger = require('../utils/logger');

const MAX_TRANSIENT_RETRIES = 2;
const RETRY_BASE_DELAY_MS = 300;
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';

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

  if (status === 401 || status === 403) {
    logger.error({ status }, 'Gemini credentials or project permissions were rejected');
    return new AiServiceError(
      'The AI service is not configured correctly. Please contact support.',
      503,
      'AI_CONFIGURATION_ERROR',
    );
  }

  if (status === 503) {
    logger.warn({ status }, 'Gemini is temporarily overloaded');
    return new AiServiceError(
      'The AI service is temporarily busy. Please try again shortly.',
      503,
      'AI_TEMPORARILY_BUSY',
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

async function callGemini(parts, temperature = 0.4, maxOutputTokens = 2048, responseMimeType = 'application/json') {
  const { model } = getGeminiConfig();
  const client = getGeminiClient();
  const models = model === FALLBACK_MODEL ? [model] : [model, FALLBACK_MODEL];

  for (const candidateModel of models) {
    for (let attempt = 0; ; attempt += 1) {
      try {
        const response = await client.models.generateContent({
          model: candidateModel,
          contents: [{ role: 'user', parts }],
          config: {
            ...(responseMimeType ? { responseMimeType } : {}),
            temperature,
            maxOutputTokens,
          },
        });
        return response && response.text ? response.text : '';
      } catch (error) {
        const status = Number(error && (error.status ?? error.code)) || 0;
        const isTransient = [500, 502, 503, 504].includes(status);
        if (status === 503 && candidateModel !== models[models.length - 1]) {
          logger.warn({ model: candidateModel, fallbackModel: FALLBACK_MODEL }, 'Switching to backup Gemini model');
          break;
        }
        if (isTransient && attempt < MAX_TRANSIENT_RETRIES) {
          const delayMs = RETRY_BASE_DELAY_MS * 2 ** attempt;
          logger.warn({ status, attempt: attempt + 1, delayMs }, 'Retrying temporary Gemini failure');
          await new Promise((resolve) => setTimeout(resolve, delayMs));
          continue;
        }
        throw mapGeminiError(error);
      }
    }
  }

  throw new AiServiceError(
    'The AI service is temporarily busy. Please try again shortly.',
    503,
    'AI_TEMPORARILY_BUSY',
  );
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

async function generateTranscription({ audioBase64, mimeType, language }) {
  const languageHint = language ? `The speaker may be using ${language}.` : '';
  const prompt = [
    'Transcribe the attached audio accurately.',
    'Keep the language that was spoken. Add normal punctuation and paragraph breaks.',
    'Do not summarize, answer questions, or add commentary. Return only the transcript.',
    languageHint,
  ].filter(Boolean).join(' ');
  const transcript = await callGemini(
    [
      { text: prompt },
      { inlineData: { mimeType, data: audioBase64 } },
    ],
    0.1,
    4096,
    'text/plain',
  );
  if (!transcript || !transcript.trim()) {
    throw new AiServiceError('No speech was detected. Try speaking closer to the microphone.', 422, 'NO_SPEECH');
  }
  return transcript.trim();
}

async function generateStudyPlan(input) {
  const prompt = buildStudyPlanPrompt(input);
  const response = await callGemini([{ text: prompt }], 0.4, 4096);
  const plan = parseJsonResponse(response, studyPlanResponseSchema, 'study plan');
  const topicSet = new Set(input.topics);
  const dailyTotals = new Map();

  for (const session of plan.sessions) {
    if (session.date < input.startDate || session.date > input.examDate || !topicSet.has(session.topic)) {
      throw new AiServiceError(
        'The AI service returned a study plan outside your requested topics or dates. Please try again.',
        502,
        'AI_PLAN_OUT_OF_SCOPE',
      );
    }
    const total = (dailyTotals.get(session.date) ?? 0) + session.durationMinutes;
    dailyTotals.set(session.date, total);
    if (total > input.availableMinutesPerDay) {
      throw new AiServiceError(
        'The AI service returned a study plan above your daily time limit. Please try again.',
        502,
        'AI_PLAN_OVER_DAILY_LIMIT',
      );
    }
  }

  const scheduledTopics = new Set(plan.sessions.map((session) => session.topic));
  if (input.topics.some((topic) => !scheduledTopics.has(topic))) {
    throw new AiServiceError(
      'The AI service did not schedule every topic. Please try again.',
      502,
      'AI_PLAN_MISSING_TOPIC',
    );
  }
  return plan;
}

module.exports = { generateSummary, generateQuiz, generateTranscription, generateStudyPlan, AiServiceError };
