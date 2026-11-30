'use strict';

const { generateSummary } = require('../services/geminiService');

async function generateSummaryHandler(req, res, next) {
  try {
    const summary = await generateSummary(req.body);
    return res.status(200).json({ summary });
  } catch (error) {
    return next(error);
  }
}

module.exports = { generateSummaryHandler };