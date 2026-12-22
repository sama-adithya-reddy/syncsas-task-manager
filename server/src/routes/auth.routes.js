const { Router } = require('express');
const ctrl = require('../controllers/auth.controller');
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { createAuthLimiter } = require('../middleware/rateLimiters');
const { registerSchema, loginSchema } = require('../validators/auth.validators');

module.exports = function authRoutes() {
  const router = Router();
  const limiter = createAuthLimiter();

  router.post('/register', validate(registerSchema), ctrl.register);
  router.post('/login', validate(loginSchema), ctrl.login);
  router.get('/me', requireAuth, ctrl.me);
  router.post('/logout', requireAuth, ctrl.logout);

  router.use(require('./account.routes')(limiter));
  return router;
};
