/**
 * config/gemini.js — Google Gemini configuration.
 *
 * Proposal ref: §7 (Gemini via Node/Express backend), §12.4 (model chosen at
 * backend build time), §14 (keys server-side only).
 *
 * SECURITY: GEMINI_API_KEY is a PRIVATE credential. It belongs ONLY in
 * backend/.env (git-ignored). It must NEVER appear in the mobile app or in
 * any EXPO_PUBLIC_* variable.
 */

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