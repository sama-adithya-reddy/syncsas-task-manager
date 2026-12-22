const { Router } = require('express');
const crypto = require('node:crypto');
const bcrypt = require('../services/passwords');
const { z } = require('zod');
const User = require('../models/User');
const Task = require('../models/Task');
const mail = require('../services/mail');
const { requireAuth, sessionCookie } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { registerSchema } = require('../validators/auth.validators');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/apiResponse');
const { SALT_ROUNDS } = require('../services/auth.service');

const digest = (token) => crypto.createHash('sha256').update(token).digest('hex');
const token = z.string().regex(/^[a-f0-9]{64}$/);
const currentPassword = z
  .string()
  .min(1)
  .refine((p) => Buffer.byteLength(p) <= 72);
const { name, email, password } = registerSchema.shape;
const preferences = z.strictObject({
  theme: z.enum(['light', 'dark', 'system']).optional(),
  compact: z.boolean().optional(),
  allowAI: z.boolean().optional(),
});
const check = (fields) => validate(z.strictObject(fields));
const invalid = () => ApiError.badRequest('This link is invalid or has expired.');
const owner = (req) => ({ _id: req.user.id, sessions: req.sessionId });
const ok = (res, data = {}) => sendSuccess(res, { data });
async function challenge(filter, field) {
  const value = crypto.randomBytes(32).toString('hex');
  const user = await User.findOneAndUpdate(filter, {
    $set: { [field]: { digest: digest(value), until: new Date(Date.now() + 1800000) } },
  });
  if (user) await mail.deliver(user.email, field, value);
}
async function confirm(req, res, next) {
  const user = await User.findOne(owner(req)).select('+password');
  if (!user || !(await bcrypt.compare(req.body.currentPassword, user.password)))
    throw new ApiError(403, 'Reauthentication failed', 'FORBIDDEN');
  req.previousHash = user.password;
  next();
}
module.exports = (limiter) => {
  const router = Router();
  const available = (_req, _res, next) =>
    next(mail.enabled() ? undefined : new ApiError(503, 'Email is not configured', 'MAIL_DISABLED'));
  router.get('/options', (_req, res) => ok(res, { emailEnabled: mail.enabled() }));
  router.post('/forgot', limiter, available, check({ email }), (req, res) => {
    // Equal response for registered and unknown addresses, independent of provider latency.
    challenge({ email: req.body.email }, 'reset').catch(() =>
      console.error(JSON.stringify({ event: 'reset_delivery_failed', requestId: req.id })),
    );
    res.status(202).json({ success: true, data: {} });
  });
  for (const field of ['reset', 'verify']) {
    router.post(
      '/' + field,
      limiter,
      check(field === 'reset' ? { token, password } : { token }),
      async (req, res) => {
        const match = { [field + '.digest']: digest(req.body.token) };
        if (!(await User.exists(match))) throw invalid();
        const changes =
          field === 'reset'
            ? { password: await bcrypt.hash(req.body.password, SALT_ROUNDS), sessions: [] }
            : { emailVerified: true };
        match[field + '.until'] = { $gt: new Date() };
        const result = await User.updateOne(match, { $set: changes, $unset: { [field]: 1 } });
        if (!result.matchedCount) throw invalid();
        if (field === 'reset') sessionCookie(res);
        ok(res);
      },
    );
  }
  router.post('/verification', requireAuth, limiter, available, async (req, res) => {
    await challenge({ ...owner(req), emailVerified: { $ne: true } }, 'verify');
    ok(res);
  });
  router.patch(
    '/profile',
    requireAuth,
    limiter,
    check({ name: name.optional(), preferences: preferences.optional() }),
    async (req, res) => {
      const update = {};
      if (req.body.name) update.name = req.body.name;
      for (const [key, value] of Object.entries(req.body.preferences || {})) update['preferences.' + key] = value;
      if (!Object.keys(update).length) throw ApiError.badRequest('No changes provided');
      const user = await User.findOneAndUpdate(
        owner(req),
        { $set: update },
        { returnDocument: 'after', runValidators: true },
      );
      if (!user) throw ApiError.unauthorized();
      ok(res, { user });
    },
  );
  router.post(
    '/password',
    requireAuth,
    limiter,
    check({ currentPassword, password }),
    confirm,
    async (req, res) => {
      const hash = await bcrypt.hash(req.body.password, SALT_ROUNDS);
      const result = await User.updateOne(
        { ...owner(req), password: req.previousHash },
        { $set: { password: hash, sessions: [] }, $unset: { reset: 1 } },
      );
      if (!result.matchedCount) throw ApiError.unauthorized();
      sessionCookie(res);
      ok(res);
    },
  );
  router.post('/logout-all', requireAuth, limiter, async (req, res) => {
    await User.updateOne(owner(req), { $set: { sessions: [] } });
    sessionCookie(res);
    ok(res);
  });
  router.get('/export', requireAuth, limiter, async (req, res) => {
    const user = await User.findOne(owner(req));
    if (!user) throw ApiError.unauthorized();
    const tasks = await Task.find({ user: user._id });
    res.attachment('taskflow.json');
    ok(res, { user, tasks });
  });
  router.delete(
    '/account',
    requireAuth,
    limiter,
    check({ currentPassword, confirmation: z.literal('DELETE') }),
    confirm,
    async (req, res) => {
      const remove = async (session) => {
        const deleted = await User.deleteOne({ ...owner(req), password: req.previousHash }, { session });
        if (!deleted.deletedCount) throw ApiError.unauthorized();
        await Task.deleteMany({ user: req.user.id }, { session });
      };
      if (process.env.NODE_ENV === 'production') await User.db.transaction(remove);
      else await remove(null);
      sessionCookie(res);
      ok(res);
    },
  );
  return router;
};
