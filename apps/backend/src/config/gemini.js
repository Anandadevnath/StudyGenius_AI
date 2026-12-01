'use strict';

const { GoogleGenAI } = require('@google/genai');

const { readEnv } = require('./env');

const GEMINI_TIMEOUT_MS = 60000;

/**
 * Returns the Gemini configuration. The model name is set via GEMINI_MODEL.
 * @returns {{apiKey: string, model: string}}
 * @throws {Error} if GEMINI_API_KEY is missing
 */
function getGeminiConfig() {
  const apiKey = readEnv('GEMINI_API_KEY', { required: true });
  const model = readEnv('GEMINI_MODEL', { fallback: 'gemini-3.1-flash-lite' });
  return { apiKey, model };
}

let client = null;

/**
 * Creates (once) and returns the Gemini client.
 *
 * The key is read lazily so tests and unconfigured environments surface the
 * clear "missing GEMINI_API_KEY" error only when the client is actually used.
 * @returns {import('@google/genai').GoogleGenAI}
 */
function getGeminiClient() {
  if (client) {
    return client;
  }
  const { apiKey } = getGeminiConfig();
  client = new GoogleGenAI({
    apiKey,
    httpOptions: { timeout: GEMINI_TIMEOUT_MS },
  });
  return client;
}

module.exports = { getGeminiConfig, getGeminiClient, GEMINI_TIMEOUT_MS };
