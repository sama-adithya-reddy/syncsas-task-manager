const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: 2,
      maxlength: 60,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      trim: true,
      lowercase: true,
      maxlength: 254,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Email is invalid'],
    },
    preferences: {
      theme: { type: String, enum: ['system', 'light', 'dark'], default: 'system' },
      compact: { type: Boolean, default: false },
      allowAI: { type: Boolean, default: false },
    },
    emailVerified: { type: Boolean, default: false },
    sessions: { type: [String], select: false, default: [] },
    reset: { type: { digest: String, until: Date }, select: false },
    verify: { type: { digest: String, until: Date }, select: false },
    password: {
      type: String,
      required: true,
      select: false, // never returned unless explicitly requested
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        delete ret.password;
        delete ret.sessions;
        delete ret.reset;
        delete ret.verify;
        return ret;
      },
    },
  },
);

userSchema.index({ email: 1 }, { unique: true });

// Embedded deadlines are checked atomically. A TTL index here would delete the entire account.
userSchema.index({ 'reset.digest': 1 }, { sparse: true });
userSchema.index({ 'verify.digest': 1 }, { sparse: true });
module.exports = mongoose.models.User || mongoose.model('User', userSchema);
