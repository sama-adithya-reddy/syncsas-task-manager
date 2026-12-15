const { rateLimit } = require('express-rate-limit');
const { loadEnv } = require('../config/env');

const message = (msg) => ({ success: false, error: { code: 'RATE_LIMITED', message: msg } });

function createAuthLimiter() {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: loadEnv().AUTH_RATE_LIMIT_MAX,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: message('Too many authentication attempts. Please try again in 15 minutes.'),
  });
}

function createAiLimiter() {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: loadEnv().AI_RATE_LIMIT_MAX,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    // AI routes sit behind requireAuth, so limit per user rather than per IP.
    keyGenerator: (req) => req.user.id,
    message: message('AI request limit reached. Please wait a few minutes and try again.'),
  });
}

module.exports = { createAuthLimiter, createAiLimiter };
