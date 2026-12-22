const mongoose = require('mongoose');

const TASK_STATUSES = ['todo', 'in_progress', 'completed'];
const TASK_PRIORITIES = ['low', 'medium', 'high'];

const subtaskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    completed: { type: Boolean, default: false },
  },
  {
    _id: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        return ret;
      },
    },
  },
);

const taskSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      immutable: true,
    },
    title: { type: String, required: true, trim: true, minlength: 1, maxlength: 200 },
    description: { type: String, trim: true, maxlength: 5000, default: '' },
    status: { type: String, enum: TASK_STATUSES, default: 'todo' },
    priority: { type: String, enum: TASK_PRIORITIES, default: 'medium' },
    category: { type: String, trim: true, maxlength: 50, default: 'General' },
    deadline: { type: Date, default: null },
    subtasks: {
      type: [subtaskSchema],
      default: [],
      validate: [(v) => v.length <= 50, 'A task can have at most 50 subtasks'],
    },
    aiGenerated: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        ret.user = ret.user.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  },
);

// Every query is scoped by user, so `user` leads each compound index.
taskSchema.index({ user: 1, createdAt: -1, _id: -1 });
taskSchema.index({ user: 1, deadline: 1 });
taskSchema.index({ user: 1, status: 1 });
taskSchema.index({ user: 1, priority: 1 });
taskSchema.index({ user: 1, category: 1 });

// Keep completedAt consistent with status on save.
taskSchema.pre('save', function syncCompletedAt() {
  if (this.isModified('status')) {
    this.completedAt = this.status === 'completed' ? this.completedAt || new Date() : null;
  }
});

const Task = mongoose.models.Task || mongoose.model('Task', taskSchema);

module.exports = Task;
module.exports.TASK_STATUSES = TASK_STATUSES;
module.exports.TASK_PRIORITIES = TASK_PRIORITIES;
