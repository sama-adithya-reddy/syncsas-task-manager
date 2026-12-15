const mongoose = require('mongoose');
const Task = require('../models/Task');

const DAY_MS = 24 * 60 * 60 * 1000;

/** All dashboard numbers are computed from the user's tasks in MongoDB. */
async function getDashboardStats(userId, now = new Date()) {
  const user = new mongoose.Types.ObjectId(String(userId));
  const weekAhead = new Date(now.getTime() + 7 * DAY_MS);
  const open = { $ne: 'completed' };

  const [facets] = await Task.aggregate([
    { $match: { user } },
    {
      $facet: {
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        byPriority: [{ $match: { status: open } }, { $group: { _id: '$priority', count: { $sum: 1 } } }],
        byCategory: [
          { $group: { _id: '$category', total: { $sum: 1 }, completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } } } },
          { $sort: { total: -1, _id: 1 } },
          { $limit: 6 },
        ],
        overdue: [{ $match: { status: open, deadline: { $ne: null, $lt: now } } }, { $count: 'count' }],
        dueThisWeek: [{ $match: { status: open, deadline: { $gte: now, $lte: weekAhead } } }, { $count: 'count' }],
        aiGenerated: [{ $match: { aiGenerated: true } }, { $count: 'count' }],
      },
    },
  ]);

  const statusCounts = { todo: 0, in_progress: 0, completed: 0 };
  facets.byStatus.forEach(({ _id, count }) => {
    statusCounts[_id] = count;
  });
  const priorityCounts = { low: 0, medium: 0, high: 0 };
  facets.byPriority.forEach(({ _id, count }) => {
    priorityCounts[_id] = count;
  });

  const total = statusCounts.todo + statusCounts.in_progress + statusCounts.completed;
  const completionRate = total === 0 ? 0 : Math.round((statusCounts.completed / total) * 100);

  const [upcoming, overdueTasks] = await Promise.all([
    Task.find({ user, status: open, deadline: { $gte: now } }).sort({ deadline: 1 }).limit(5),
    Task.find({ user, status: open, deadline: { $ne: null, $lt: now } }).sort({ deadline: 1 }).limit(5),
  ]);

  return {
    total,
    completed: statusCounts.completed,
    inProgress: statusCounts.in_progress,
    todo: statusCounts.todo,
    pending: statusCounts.todo + statusCounts.in_progress,
    overdue: facets.overdue[0]?.count || 0,
    dueThisWeek: facets.dueThisWeek[0]?.count || 0,
    aiGenerated: facets.aiGenerated[0]?.count || 0,
    completionRate,
    statusBreakdown: statusCounts,
    openByPriority: priorityCounts,
    categories: facets.byCategory.map((c) => ({ name: c._id || 'Uncategorised', total: c.total, completed: c.completed })),
    upcomingDeadlines: upcoming.map((t) => t.toJSON()),
    overdueTasks: overdueTasks.map((t) => t.toJSON()),
  };
}

module.exports = { getDashboardStats };
