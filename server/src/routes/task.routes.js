const { Router } = require('express');
const ctrl = require('../controllers/task.controller');
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const ApiError = require('../utils/ApiError');
const {
  createTaskSchema,
  updateTaskSchema,
  listTasksQuerySchema,
  taskIdParamsSchema,
} = require('../validators/task.validators');

// A malformed task id is reported as 404, the same as any task the user can't access.
function validateTaskId(req, _res, next) {
  const result = taskIdParamsSchema.safeParse(req.params);
  if (!result.success) return next(ApiError.notFound('Task not found'));
  req.validated = { ...(req.validated || {}), params: result.data };
  return next();
}

module.exports = function taskRoutes() {
  const router = Router();
  router.use(requireAuth);

  router.get('/', validate(listTasksQuerySchema, 'query'), ctrl.list);
  router.post('/', validate(createTaskSchema), ctrl.create);
  router.get('/categories', ctrl.categories);
  router.get('/:id', validateTaskId, ctrl.get);
  router.patch('/:id', validateTaskId, validate(updateTaskSchema), ctrl.update);
  router.delete('/:id', validateTaskId, ctrl.remove);

  return router;
};
