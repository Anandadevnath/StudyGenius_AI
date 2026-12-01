'use strict';

const express = require('express');

const { createAiRateLimiter } = require('../middleware/rateLimit');
const { validateBody } = require('../validators');
const { summaryRequestSchema } = require('../validators/summary');
const { quizRequestSchema } = require('../validators/quiz');
const { generateSummaryHandler, generateQuizHandler } = require('../controllers/aiController');

const router = express.Router();

router.use(createAiRateLimiter());

router.post('/summary', validateBody(summaryRequestSchema), generateSummaryHandler);
router.post('/quiz', validateBody(quizRequestSchema), generateQuizHandler);

module.exports = router;
