const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const { loadEnv } = require('./config/env');
const apiRoutes = require('./routes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

/**
 * Builds the Express app without connecting to a database or listening on a
 * port, so integration tests can mount it with Supertest.
 */
function createApp() {
  const env = loadEnv();
  const app = express();

  app.disable('x-powered-by');
  if (env.TRUST_PROXY) app.set('trust proxy', 1); // Render/Vercel sit behind one proxy

  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        // Allow non-browser clients (curl, health checks) that send no Origin.
        if (!origin || env.CLIENT_ORIGINS.includes(origin)) return callback(null, true);
        return callback(null, false);
      },
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 600,
    })
  );
  app.use(express.json({ limit: '100kb' }));
  if (env.NODE_ENV === 'development') app.use(morgan('dev'));

  app.get('/', (_req, res) => res.json({ success: true, data: { name: 'TaskFlow AI API', docs: '/api/health' } }));
  app.use('/api', apiRoutes());

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
