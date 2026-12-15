'use strict';

const { GoogleGenAI } = require('@google/genai');

const { readEnv } = require('./env');

const GEMINI_TIMEOUT_MS = 60000;

function getGeminiConfig() {
  const apiKey = readEnv('GEMINI_API_KEY', { required: true });
  const model = readEnv('GEMINI_MODEL', { fallback: 'gemini-3.1-flash-lite' });
  return { apiKey, model };
}

let client = null;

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

module.exports = { getGeminiConfig, getGeminiClient };
