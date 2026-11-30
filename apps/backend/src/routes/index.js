'use strict';

const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');

router.use('/health', require('./health'));

router.get('/auth/me', requireAuth, (req, res) => {
  res.status(200).json({ user: req.user });
});

router.use('/ai', requireAuth, require('./ai'));

module.exports = router;