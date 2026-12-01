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
