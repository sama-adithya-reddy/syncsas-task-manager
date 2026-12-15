const { Router } = require('express');
const ctrl = require('../controllers/ai.controller');
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { createAiLimiter } = require('../middleware/rateLimiters');
const { generateDescriptionSchema, generateSubtasksSchema } = require('../validators/ai.validators');

module.exports = function aiRoutes() {
  const router = Router();
  router.use(requireAuth);
  const limiter = createAiLimiter();

  router.get('/status', ctrl.status);
  router.post('/description', limiter, validate(generateDescriptionSchema), ctrl.description);
  router.post('/subtasks', limiter, validate(generateSubtasksSchema), ctrl.subtasks);

  return router;
};
