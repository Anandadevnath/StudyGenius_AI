/**
 * controllers/aiController.js — AI endpoint request handlers.
 *
 * Proposal ref: §5.4 (summaries), §5.5 (quizzes), §5.6 (planner). Controllers
 * are thin: they delegate to the Gemini service and let the central error
 * handler shape failures.
 */

'use strict';

const { generateSummary } = require('../services/geminiService');

/** POST /api/ai/summary — generate a structured summary. */
async function generateSummaryHandler(req, res, next) {
  try {
    const summary = await generateSummary(req.body);
    return res.status(200).json({ summary });
  } catch (error) {
    return next(error);
  }
}

module.exports = { generateSummaryHandler };