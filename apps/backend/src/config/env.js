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

function getServerConfig() {
  return {
    port: Number.parseInt(readEnv('PORT', { fallback: '4000' }), 10),
    nodeEnv: readEnv('NODE_ENV', { fallback: 'development' }),
    allowedOrigins: readEnv('ALLOWED_ORIGINS', { fallback: '' })
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  };
}

function getRateLimitConfig() {
  return {
    windowMs: Number.parseInt(readEnv('RATE_LIMIT_WINDOW_MS', { fallback: '900000' }), 10),
    max: Number.parseInt(readEnv('RATE_LIMIT_MAX', { fallback: '100' }), 10),
  };
}

function getAiRateLimitConfig() {
  return {
    windowMs: Number.parseInt(readEnv('AI_RATE_LIMIT_WINDOW_MS', { fallback: '600000' }), 10),
    max: Number.parseInt(readEnv('AI_RATE_LIMIT_MAX', { fallback: '20' }), 10),
  };
}

module.exports = {
  readEnv,
  getServerConfig,
  getRateLimitConfig,
  getAiRateLimitConfig,
};