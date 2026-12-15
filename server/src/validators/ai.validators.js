const { z } = require('zod');

const base = {
  title: z.string({ error: 'Task title is required' }).trim().min(3, 'Enter a task title of at least 3 characters').max(200),
  description: z.string().trim().max(5000).optional(),
  category: z.string().trim().max(50).optional(),
  // Different variant numbers produce different suggestions (used by "Regenerate").
  variant: z.coerce.number().int().min(0).max(1000).optional().default(0),
};

const generateDescriptionSchema = z.object(base).strict();

const generateSubtasksSchema = z
  .object({ ...base, count: z.coerce.number().int().min(2).max(10).optional().default(5) })
  .strict();

module.exports = { generateDescriptionSchema, generateSubtasksSchema };
