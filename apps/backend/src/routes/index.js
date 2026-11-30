/**
 * routes/index.js — API surface router.
 *
 * Mounts the health check and the authenticated AI endpoints.
 */
'use strict';

const express = require('express');
const healthRouter = require('./health');
const aiRouter = require('./ai');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.use('/health', healthRouter);

// Authenticated probe: verifies ID-token wiring without exposing a feature.
router.get('/auth/me', requireAuth, (req, res) => {
  res.status(200).json({ user: req.user });
});

// AI endpoints are always authenticated (proposal §8, §14).
router.use('/ai', requireAuth, aiRouter);

module.exports = router;