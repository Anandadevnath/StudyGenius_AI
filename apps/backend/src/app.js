/**
 * src/app.js — Express application factory.
 */
'use strict';

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const pinoHttp = require('pino-http');

const logger = require('./utils/logger');
const { getServerConfig } = require('./config/env');
const { createApiRateLimiter } = require('./middleware/rateLimit');
const { errorHandler } = require('./middleware/errorHandler');
const apiRouter = require('./routes');

function createApp() {
  const app = express();
  const { allowedOrigins } = getServerConfig();

  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    cors({
      origin: allowedOrigins.length > 0 ? allowedOrigins : true,
      credentials: false,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(pinoHttp({ logger }));
  app.use(createApiRateLimiter());

  app.use('/api', apiRouter);

  app.get('/', (_req, res) => {
    res.status(200).json({ service: 'studygenius-ai-backend', docs: '/api/health' });
  });

  app.use((_req, res) => {
    res.status(404).json({ error: { status: 404, message: 'Not found' } });
  });

  app.use(errorHandler);

  return app;
}

module.exports = createApp;