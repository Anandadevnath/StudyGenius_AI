'use strict';

const rateLimit = require('express-rate-limit');
const { getRateLimitConfig, getAiRateLimitConfig } = require('../config/env');

function buildLimiter({ windowMs, max }, message) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: { status: 429, message } },
  });
}

function createApiRateLimiter() {
  return buildLimiter(getRateLimitConfig(), 'Too many requests. Please try again later.');
}

/** Stricter limiter for AI endpoints. */
function createAiRateLimiter() {
  return buildLimiter(
    getAiRateLimitConfig(),
    'Too many AI requests. Please wait a moment and try again.',
  );
}

module.exports = { createApiRateLimiter, createAiRateLimiter };
