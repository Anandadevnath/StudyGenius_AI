'use strict';

function readEnv(name, opts = {}) {
  const { required = false, fallback } = opts;
  const value = process.env[name];

  if (value === undefined || value === '') {
    if (required) {
      throw new Error(
        `Missing required environment variable: ${name}. ` +
          'Copy backend/.env.example to backend/.env and fill in the value.',
      );
    }
    return fallback;
  }
  return value;
}

function readInt(name, fallback) {
  return Number.parseInt(readEnv(name, { fallback }), 10);
}

function getServerConfig() {
  return {
    port: readInt('PORT', '4000'),
    nodeEnv: readEnv('NODE_ENV', { fallback: 'development' }),
    allowedOrigins: readEnv('ALLOWED_ORIGINS', { fallback: '' })
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  };
}

function getRateLimitConfig() {
  return {
    windowMs: readInt('RATE_LIMIT_WINDOW_MS', '900000'),
    max: readInt('RATE_LIMIT_MAX', '100'),
  };
}

function getAiRateLimitConfig() {
  return {
    windowMs: readInt('AI_RATE_LIMIT_WINDOW_MS', '600000'),
    max: readInt('AI_RATE_LIMIT_MAX', '20'),
  };
}

module.exports = { readEnv, getServerConfig, getRateLimitConfig, getAiRateLimitConfig };
