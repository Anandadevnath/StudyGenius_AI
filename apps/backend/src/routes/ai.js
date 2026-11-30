/**
 * routes/ai.js — authenticated AI endpoint surface.
 *
 * Mounted behind `requireAuth` (see routes/index.js). Applies the stricter AI
 * rate limiter and request-body validation before delegating to controllers.
 *
 * Proposal ref: §8 (secure AI backend), §14 (rate limits, validation).
 */

'use strict';

const express = require('express');

const { createAiRateLimiter } = require('../middleware/rateLimit');
const { validateBody } = require('../validators');
const { summaryRequestSchema } = require('../validators/summary');
const { generateSummaryHandler } = require('../controllers/aiController');

const router = express.Router();

router.use(createAiRateLimiter());

router.post('/summary', validateBody(summaryRequestSchema), generateSummaryHandler);

module.exports = router;