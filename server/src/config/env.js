const path = require('path');
const dotenv = require('dotenv');
const { z } = require('zod');

if (process.env.NODE_ENV !== 'test') dotenv.config({ path: path.resolve(__dirname, '../../.env'), quiet: true });

const booleanString = z
  .enum(['true', 'false'])
  .default('false')
  .transform((v) => v === 'true');

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().int().positive().default(5000),
    MONGODB_URI: z.string().trim().optional(),
    JWT_SECRET: z.string().optional(),
    JWT_EXPIRES_IN: z.string().default('7d'),
    CLIENT_URL: z.string().default('http://localhost:5173'),
    AI_PROVIDER: z.enum(['mock', 'anthropic']).default('mock'),
    ANTHROPIC_API_KEY: z.string().optional(),
    ANTHROPIC_MODEL: z.string().default('claude-opus-5-5'),
    MOCK_AI_LATENCY_MS: z.coerce.number().int().min(0).max(10000).default(600),
    AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
    AI_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(30),
    RESEND_API_KEY: z.string().optional(),
    EMAIL_FROM: z.string().optional(),
    API_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(300),
    TRUST_PROXY: booleanString,
    SERVE_CLIENT: booleanString,
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== 'test' && !env.MONGODB_URI) {
      ctx.addIssue({ code: 'custom', path: ['MONGODB_URI'], message: 'MONGODB_URI is required' });
    }
    if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) {
      if (env.NODE_ENV !== 'test') {
        ctx.addIssue({
          code: 'custom',
          path: ['JWT_SECRET'],
          message: 'JWT_SECRET is required and must be at least 32 characters',
        });
      }
    }
    if (env.JWT_SECRET && /^replace-with/i.test(env.JWT_SECRET)) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_SECRET'],
        message: 'JWT_SECRET still has the placeholder value from .env.example; generate a random secret',
      });
    }
    const problem = (key, message) => ctx.addIssue({ code: 'custom', path: [key], message });
    if (env.MONGODB_URI && !/^mongodb(?:\+srv)?:\/\/[^\s/]+\/[^?\s/]+(?:\?.*)?$/.test(env.MONGODB_URI))
      problem('MONGODB_URI', 'Expected MongoDB URI with a database name');
    if (env.NODE_ENV === 'production') {
      if (
        !env.MONGODB_URI?.startsWith('mongodb+srv://') ||
        /(?:tls|ssl)=false|tlsAllowInvalid|tlsInsecure/i.test(env.MONGODB_URI)
      )
        problem('MONGODB_URI', 'Production requires a TLS Atlas SRV URI');
      if (/^(test-|local-dev)/.test(env.JWT_SECRET || '')) problem('JWT_SECRET', 'Development key rejected');
    }
    if (!/^[1-9]\d*[smhd]$/.test(env.JWT_EXPIRES_IN)) problem('JWT_EXPIRES_IN', 'Use a duration such as 7d');
    for (const raw of env.CLIENT_URL.split(',')) {
      try {
        const url = new URL(raw.trim());
        if (
          !['http:', 'https:'].includes(url.protocol) ||
          url.origin !== raw.trim().replace(/\/$/, '') ||
          url.hostname.includes('*') ||
          (env.NODE_ENV === 'production' && url.protocol !== 'https:')
        )
          throw Error();
      } catch {
        problem('CLIENT_URL', 'Use exact origins and HTTPS in production');
      }
    }
    const duration = env.JWT_EXPIRES_IN;
    const seconds = Number(duration.slice(0, -1)) * { s: 1, m: 60, h: 3600, d: 86400 }[duration.at(-1)];
    if (seconds > 604800) problem('JWT_EXPIRES_IN', 'Maximum lifetime is seven days');
    if (Boolean(env.EMAIL_FROM) !== Boolean(env.RESEND_API_KEY))
      problem('EMAIL_FROM', 'Configure both email settings or neither');
    if (env.AI_PROVIDER === 'anthropic' && !env.ANTHROPIC_API_KEY) {
      ctx.addIssue({
        code: 'custom',
        path: ['ANTHROPIC_API_KEY'],
        message: 'ANTHROPIC_API_KEY is required when AI_PROVIDER=anthropic',
      });
    }
  });

let cached;

/**
 * Validates process.env once and returns a frozen, typed config object.
 * Throws with a readable list of problems if the environment is invalid.
 */
function loadEnv() {
  if (cached) return cached;
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    const problems = result.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }
  const env = result.data;
  if (env.NODE_ENV === 'test' && !env.JWT_SECRET) {
    env.JWT_SECRET = 'test-only-secret-that-is-at-least-32-characters-long';
  }
  env.CLIENT_ORIGINS = env.CLIENT_URL.split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);
  cached = Object.freeze(env);
  return cached;
}

/** Test helper: forget the cached config so a test can change process.env. */
function resetEnvCache() {
  cached = undefined;
}

module.exports = { loadEnv, resetEnvCache };
