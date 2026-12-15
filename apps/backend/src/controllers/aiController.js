'use strict';

const {
  generateSummary,
  generateQuiz,
  generateTranscription,
  generateStudyPlan,
} = require('../services/geminiService');

// Express 5 forwards rejected promises to the error handler.
const respondWith = (generate, key) => async (req, res) => {
  res.status(200).json({ [key]: await generate(req.body) });
};

module.exports = {
  generateSummaryHandler: respondWith(generateSummary, 'summary'),
  generateQuizHandler: respondWith(generateQuiz, 'quiz'),
  generateTranscriptionHandler: respondWith(generateTranscription, 'transcript'),
  generateStudyPlanHandler: respondWith(generateStudyPlan, 'plan'),
};
