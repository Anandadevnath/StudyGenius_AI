/**
 * tests/config.test.js — Gemini config fails clearly when unconfigured.
 */
'use strict';

const { getGeminiConfig } = require('../src/config/gemini');

describe('gemini config', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.GEMINI_API_KEY;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('Gemini config throws a clear error when GEMINI_API_KEY is missing', () => {
    expect(() => getGeminiConfig()).toThrow(
      /Missing required environment variable: GEMINI_API_KEY/,
    );
  });
});
