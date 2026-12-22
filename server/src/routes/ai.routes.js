const { Router } = require('express');
const ctrl = require('../controllers/ai.controller');
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { createAiLimiter } = require('../middleware/rateLimiters');
const { generateDescriptionSchema, generateSubtasksSchema } = require('../validators/ai.validators');

module.exports = function aiRoutes() {
  const router = Router();
  router.use(requireAuth);
  router.use((req, res, next) => {
    if (
      req.method === 'POST' &&
      require('../config/env').loadEnv().AI_PROVIDER === 'anthropic' &&
      !req.user.preferences?.allowAI
    )
      return res
        .status(403)
        .json({
          success: false,
          error: { code: 'CONSENT_REQUIRED', message: 'Enable external AI in Settings first.' },
        });
    next();
  });
  const limiter = createAiLimiter();

  router.get('/status', ctrl.status);
  router.post('/description', limiter, validate(generateDescriptionSchema), ctrl.description);
  router.post('/subtasks', limiter, validate(generateSubtasksSchema), ctrl.subtasks);

  return router;
};
