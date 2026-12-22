const { z } = require('zod');
const { TASK_STATUSES, TASK_PRIORITIES } = require('../models/Task');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

const subtaskInput = z.object({
  id: objectId.optional(),
  title: z.string().trim().min(1, 'Subtask title is required').max(200),
  completed: z.boolean().optional().default(false),
});

// Accepts an ISO date/datetime string, or null/'' to clear the deadline.
const deadline = z.union([z.string().trim(), z.null()]).transform((val, ctx) => {
  if (val === null || val === '') return null;
  const date = new Date(val);
  if (Number.isNaN(date.getTime())) {
    ctx.addIssue({ code: 'custom', message: 'Deadline must be a valid date' });
    return z.NEVER;
  }
  return date;
});

const taskFields = {
  title: z.string({ error: 'Title is required' }).trim().min(1, 'Title is required').max(200),
  description: z.string().trim().max(5000).optional(),
  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  category: z
    .string()
    .trim()
    .max(50)
    .optional()
    .transform((v) => (v === '' ? undefined : v)),
  deadline: deadline.optional(),
  subtasks: z.array(subtaskInput).max(50).optional(),
  aiGenerated: z.boolean().optional(),
};

// `.strict()` rejects unknown keys such as `user`, so ownership can never be
// supplied by the client.
const createTaskSchema = z.object(taskFields).strict();

const updateTaskSchema = z
  .object(taskFields)
  .partial()
  .strict()
  .refine((obj) => Object.keys(obj).length > 0, { message: 'At least one field must be provided' });

const csvEnum = (values) =>
  z
    .string()
    .optional()
    .transform((v, ctx) => {
      if (!v) return undefined;
      const parts = v
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);
      const bad = parts.filter((p) => !values.includes(p));
      if (bad.length) {
        ctx.addIssue({ code: 'custom', message: `Invalid value(s): ${bad.join(', ')}` });
        return z.NEVER;
      }
      return parts;
    });

const listTasksQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(100).optional(),
  status: csvEnum(TASK_STATUSES),
  priority: csvEnum(TASK_PRIORITIES),
  category: z.string().trim().max(50).optional(),
  from: z.iso.datetime().optional(),
  before: z.iso.datetime().optional(),
  overdue: z.enum(['true', 'false']).optional(),
  sortBy: z.enum(['createdAt', 'deadline', 'priority', 'title', 'updatedAt']).default('createdAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
});

const taskIdParamsSchema = z.object({ id: objectId });

module.exports = { createTaskSchema, updateTaskSchema, listTasksQuerySchema, taskIdParamsSchema };
