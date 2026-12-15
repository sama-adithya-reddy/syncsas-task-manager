const { Router } = require('express');
const ctrl = require('../controllers/dashboard.controller');
const { requireAuth } = require('../middleware/auth');

module.exports = function dashboardRoutes() {
  const router = Router();
  router.get('/stats', requireAuth, ctrl.stats);
  return router;
};
