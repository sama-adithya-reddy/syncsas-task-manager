const { getDashboardStats } = require('../services/stats.service');
const { sendSuccess } = require('../utils/apiResponse');

async function stats(req, res) {
  const data = await getDashboardStats(req.user.id);
  sendSuccess(res, { data });
}

module.exports = { stats };
