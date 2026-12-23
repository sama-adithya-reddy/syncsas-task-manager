const path = require('node:path');
const fs = require('node:fs');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const { randomUUID } = require('node:crypto');
const { rateLimit } = require('express-rate-limit');
const { loadEnv } = require('./config/env');
const apiRoutes = require('./routes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

/**
 * Builds the Express app without connecting to a database or listening on a
 * port, so integration tests can mount it with Supertest.
 */
function createApp({ clientDir = path.resolve(__dirname, '../../client/dist') } = {}) {
  const env = loadEnv();
  const app = express();

  app.disable('x-powered-by');
  if (env.TRUST_PROXY) app.set('trust proxy', 1); // Render/Vercel sit behind one proxy

  app.use(helmet());
  app.use((req, res, next) => {
    const started = performance.now();
    req.id = randomUUID();
    res.set({ 'X-Request-ID': req.id, 'Cache-Control': 'no-store' });
    if (env.NODE_ENV !== 'test')
      res.on('finish', () =>
        console.log(
          JSON.stringify({
            event: 'http',
            requestId: req.id,
            method: req.method,
            route: req.route?.path || 'unmatched',
            status: res.statusCode,
            durationMs: Math.round(performance.now() - started),
          }),
        ),
      );
    const origin = req.get('Origin');
    if (origin && !env.CLIENT_ORIGINS.includes(origin) && !['GET', 'HEAD', 'OPTIONS'].includes(req.method))
      return res.status(403).json({ success: false, error: { code: 'ORIGIN', message: 'Origin denied' } });
    next();
  });
  app.use(
    cors({
      origin(origin, callback) {
        // Allow non-browser clients (curl, health checks) that send no Origin.
        if (!origin || env.CLIENT_ORIGINS.includes(origin)) return callback(null, true);
        return callback(null, false);
      },
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      credentials: true,
      allowedHeaders: ['Content-Type', 'Authorization', 'X-TaskFlow'],
      maxAge: 600,
    }),
  );

  app.use(
    '/api',
    rateLimit({
      windowMs: 60000,
      limit: env.API_RATE_LIMIT_MAX,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { success: false, error: { code: 'RATE_LIMITED', message: 'Please retry later.' } },
      skip: (req) => ['/health', '/ready'].includes(req.path),
    }),
  );

  app.use(express.json({ limit: '100kb' }));
  app.use('/api', apiRoutes());
  app.use('/api', notFound);

  if (env.SERVE_CLIENT) {
    const index = path.join(clientDir, 'index.html');
    if (!fs.existsSync(index)) throw new Error('Build the client before starting with SERVE_CLIENT=true');
    app.use(express.static(clientDir, { index: false, redirect: false }));
    app.get(/.*/, (req, res, next) => {
      if (!req.accepts('html') || req.path.includes('.') || req.path.startsWith('/assets/')) return next();
      res.sendFile(index);
    });
  } else {
    app.get('/', (_req, res) => res.json({ success: true, data: { name: 'TaskFlow AI API', docs: '/api/health' } }));
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
