const taskService = require('../services/task.service');
const { sendSuccess } = require('../utils/apiResponse');

// Ownership always comes from req.user.id (set by requireAuth from the JWT).

async function list(req, res) {
  const { tasks, pagination } = await taskService.listTasks(req.user.id, req.validated.query);
  sendSuccess(res, { data: tasks, meta: { pagination } });
}

async function get(req, res) {
  const task = await taskService.getTask(req.user.id, req.validated.params.id);
  sendSuccess(res, { data: task.toJSON() });
}

async function create(req, res) {
  const task = await taskService.createTask(req.user.id, req.body);
  sendSuccess(res, { status: 201, data: task, message: 'Task created' });
}

async function update(req, res) {
  const task = await taskService.updateTask(req.user.id, req.validated.params.id, req.body);
  sendSuccess(res, { data: task, message: 'Task updated' });
}

async function remove(req, res) {
  await taskService.deleteTask(req.user.id, req.validated.params.id);
  sendSuccess(res, { message: 'Task deleted' });
}

async function categories(req, res) {
  const list = await taskService.listCategories(req.user.id);
  sendSuccess(res, { data: list });
}

module.exports = { list, get, create, update, remove, categories };
