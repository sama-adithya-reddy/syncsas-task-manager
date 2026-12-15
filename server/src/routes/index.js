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
        ai: providerInfo(),
        uptimeSeconds: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
      },
    });
  });

  router.use('/auth', authRoutes());
  router.use('/tasks', taskRoutes());
  router.use('/dashboard', dashboardRoutes());
  router.use('/ai', aiRoutes());

  return router;
};
