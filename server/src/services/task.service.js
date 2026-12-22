const mongoose = require('mongoose');
const Task = require('../models/Task');
const ApiError = require('../utils/ApiError');
const escapeRegex = require('../utils/escapeRegex');

const toObjectId = (id) => new mongoose.Types.ObjectId(String(id));

/**
 * SECURITY: every query in this module includes `user: <authenticated user id>`.
 * A task id that exists but belongs to someone else is indistinguishable from a
 * task id that doesn't exist: both produce 404.
 */
function ownedFilter(userId, taskId) {
  return { _id: toObjectId(taskId), user: toObjectId(userId) };
}

function buildMatch(userId, query) {
  const match = { user: toObjectId(userId) };
  if (query.status?.length) match.status = { $in: query.status };
  if (query.priority?.length) match.priority = { $in: query.priority };
  if (query.category) match.category = { $regex: `^${escapeRegex(query.category)}$`, $options: 'i' };
  if (query.from || query.before) {
    match.deadline = {};
    if (query.from) match.deadline.$gte = new Date(query.from);
    if (query.before) match.deadline.$lt = new Date(query.before);
  }
  if (query.overdue === 'true') {
    const cutoff = match.deadline?.$lt;
    match.deadline = { ...match.deadline, $ne: null, $lt: cutoff && cutoff < new Date() ? cutoff : new Date() };
    match.status = { $ne: 'completed', ...(query.status?.length ? { $in: query.status } : {}) };
  }
  if (query.search) {
    const re = { $regex: escapeRegex(query.search), $options: 'i' };
    match.$or = [{ title: re }, { description: re }, { category: re }, { 'subtasks.title': re }];
  }
  return match;
}

function buildSort(sortBy, order) {
  const dir = order === 'asc' ? 1 : -1;
  switch (sortBy) {
    case 'deadline':
      // Tasks without a deadline always go last, whichever direction is chosen.
      return { _noDeadline: 1, deadline: dir, _id: -1 };
    case 'priority':
      return { _priorityRank: dir, deadline: 1, _id: -1 };
    case 'title':
      return { _titleLower: dir, _id: -1 };
    case 'updatedAt':
      return { updatedAt: dir, _id: -1 };
    default:
      return { createdAt: dir, _id: dir };
  }
}

async function listTasks(userId, query) {
  const { page, limit, sortBy, order } = query;
  const pipeline = [
    { $match: buildMatch(userId, query) },
    {
      $addFields: {
        _noDeadline: { $cond: [{ $ifNull: ['$deadline', false] }, 0, 1] },
        _priorityRank: {
          $switch: {
            branches: [
              { case: { $eq: ['$priority', 'high'] }, then: 3 },
              { case: { $eq: ['$priority', 'medium'] }, then: 2 },
            ],
            default: 1,
          },
        },
        _titleLower: { $toLower: '$title' },
      },
    },
    { $sort: buildSort(sortBy, order) },
    {
      $facet: {
        items: [
          { $skip: (page - 1) * limit },
          { $limit: limit },
          { $project: { _noDeadline: 0, _priorityRank: 0, _titleLower: 0 } },
        ],
        total: [{ $count: 'count' }],
      },
    },
  ];

  // Keep common indexed sorts directly after $match.
  if (sortBy === 'createdAt' || sortBy === 'updatedAt') pipeline.splice(1, 1);
  const [result] = await Task.aggregate(pipeline).option({ maxTimeMS: 10000 });
  const total = result.total[0]?.count || 0;
  const tasks = result.items.map((doc) => Task.hydrate(doc).toJSON());
  return {
    tasks,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      hasNextPage: page * limit < total,
      hasPrevPage: page > 1,
    },
  };
}

async function getTask(userId, taskId) {
  const task = await Task.findOne(ownedFilter(userId, taskId));
  if (!task) throw ApiError.notFound('Task not found');
  return task;
}

// Client sends subtasks as { id?, title, completed }; Mongo stores _id.
function normalize(data) {
  if (!data.subtasks) return data;
  return {
    ...data,
    subtasks: data.subtasks.map(({ id, title, completed }) =>
      id ? { _id: id, title, completed } : { title, completed },
    ),
  };
}

async function createTask(userId, data) {
  const task = await Task.create({ ...normalize(data), user: userId });
  // Cover an in-flight create that raced account deletion after requireAuth.
  if (!(await require('../models/User').exists({ _id: userId }))) {
    await Task.deleteOne({ _id: task._id, user: userId });
    throw ApiError.unauthorized();
  }
  return task.toJSON();
}

async function updateTask(userId, taskId, rawData) {
  const data = normalize(rawData);
  const task = await getTask(userId, taskId);
  // Assign field by field and save(), so schema validators and the
  // completedAt hook run. `user` cannot be in `data` (strict validator).
  Object.entries(data).forEach(([key, value]) => {
    task.set(key, value);
  });
  await task.save();
  return task.toJSON();
}

async function deleteTask(userId, taskId) {
  const result = await Task.deleteOne(ownedFilter(userId, taskId));
  if (result.deletedCount === 0) throw ApiError.notFound('Task not found');
}

async function listCategories(userId) {
  const categories = await Task.distinct('category', { user: toObjectId(userId) });
  return categories.filter(Boolean).sort((a, b) => a.localeCompare(b));
}

module.exports = { listTasks, getTask, createTask, updateTask, deleteTask, listCategories };
