const { Router } = require('express');
const { dbState } = require('../config/db');
const { providerInfo } = require('../services/ai');
const authRoutes = require('./auth.routes');
const taskRoutes = require('./task.routes');
const dashboardRoutes = require('./dashboard.routes');
const aiRoutes = require('./ai.routes');

module.exports = function apiRoutes() {
  const router = Router();

  router.get('/health', (_req, res) => {
    const db = dbState();
    res.status(db === 'connected' ? 200 : 503).json({
      success: db === 'connected',
      data: {
        status: db === 'connected' ? 'ok' : 'degraded',
        database: db,
        ...(process.env.NODE_ENV === 'production' ? {} : { ai: providerInfo() }),
        uptimeSeconds: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
      },
    });
  });

  router.get('/ready', (_req, res) =>
    res.status(dbState() === 'connected' ? 200 : 503).json({ success: dbState() === 'connected' }),
  );
  router.use(['/auth/register', '/auth/login'], require('../middleware/rateLimiters').createAuthLimiter());
  router.use((_req, res, next) =>
    dbState() === 'connected'
      ? next()
      : res.status(503).json({ success: false, error: { code: 'OFFLINE', message: 'Temporarily unavailable' } }),
  );
  router.use('/auth', authRoutes());
  router.use('/tasks', taskRoutes());
  router.use('/dashboard', dashboardRoutes());
  router.use('/ai', aiRoutes());

  return router;
};
