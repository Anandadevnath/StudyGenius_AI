'use strict';

const {
  generateSummary,
  generateQuiz,
  generateTranscription,
  generateStudyPlan,
} = require('../services/geminiService');

async function generateSummaryHandler(req, res, next) {
  try {
    const summary = await generateSummary(req.body);
    return res.status(200).json({ summary });
  } catch (error) {
    return next(error);
  }
}

async function generateQuizHandler(req, res, next) {
  try {
    const quiz = await generateQuiz(req.body);
    return res.status(200).json({ quiz });
  } catch (error) {
    return next(error);
  }
}

async function generateTranscriptionHandler(req, res, next) {
  try {
    const transcript = await generateTranscription(req.body);
    return res.status(200).json({ transcript });
  } catch (error) {
    return next(error);
  }
}

async function generateStudyPlanHandler(req, res, next) {
  try {
    const plan = await generateStudyPlan(req.body);
    return res.status(200).json({ plan });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  generateSummaryHandler,
  generateQuizHandler,
  generateTranscriptionHandler,
  generateStudyPlanHandler,
};
