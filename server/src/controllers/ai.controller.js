const aiService = require('../services/ai');
const { sendSuccess } = require('../utils/apiResponse');

async function status(_req, res) {
  sendSuccess(res, { data: aiService.providerInfo() });
}

async function description(req, res) {
  const data = await aiService.suggestDescription(req.body);
  sendSuccess(res, { data });
}

async function subtasks(req, res) {
  const data = await aiService.suggestSubtasks(req.body);
  sendSuccess(res, { data });
}

module.exports = { status, description, subtasks };
