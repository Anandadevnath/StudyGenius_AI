'use strict';

const express = require('express');

const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.use('/health', require('./health'));
router.use('/auth', require('./auth'));
router.use('/ai', requireAuth, require('./ai'));

module.exports = router;
