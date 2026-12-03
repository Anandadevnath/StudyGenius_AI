'use strict';

const express = require('express');

const { createAiRateLimiter } = require('../middleware/rateLimit');
const { validateBody } = require('../validators');
const { summaryRequestSchema } = require('../validators/summary');
const { quizRequestSchema } = require('../validators/quiz');
const { transcriptionRequestSchema } = require('../validators/transcription');
const { studyPlanRequestSchema } = require('../validators/studyPlan');
const {
  generateSummaryHandler,
  generateQuizHandler,
  generateTranscriptionHandler,
  generateStudyPlanHandler,
} = require('../controllers/aiController');

const router = express.Router();

router.use(createAiRateLimiter());

router.post('/summary', validateBody(summaryRequestSchema), generateSummaryHandler);
router.post('/quiz', validateBody(quizRequestSchema), generateQuizHandler);
router.post('/transcribe', validateBody(transcriptionRequestSchema), generateTranscriptionHandler);
router.post('/plan', validateBody(studyPlanRequestSchema), generateStudyPlanHandler);

module.exports = router;
