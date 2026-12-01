'use strict';

const rateLimit = require('express-rate-limit');
const { getRateLimitConfig, getAiRateLimitConfig } = require('../config/env');

function createApiRateLimiter() {
  const { windowMs, max } = getRateLimitConfig();
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: { status: 429, message: 'Too many requests. Please try again later.' } },
  });
}

/** Stricter limiter for AI endpoints. */
function createAiRateLimiter() {
  const { windowMs, max } = getAiRateLimitConfig();
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: { status: 429, message: 'Too many AI requests. Please wait a moment and try again.' } },
  });
}

module.exports = { createApiRateLimiter, createAiRateLimiter };
