const { loadEnv } = require('../config/env');
const ApiError = require('../utils/ApiError');
const outbox = [];
function enabled() {
  const env = loadEnv();
  return env.NODE_ENV === 'test' || Boolean(env.RESEND_API_KEY && env.EMAIL_FROM);
}
async function deliver(to, action, token) {
  const env = loadEnv();
  const subject = action === 'reset' ? 'Reset your TaskFlow password' : 'Verify your TaskFlow email';
  const text = subject + ' within 30 minutes: ' + env.CLIENT_ORIGINS[0] + '/' + action + '#token=' + token;
  if (env.NODE_ENV === 'test') {
    outbox.push({ to, text });
    return;
  }
  if (!enabled()) throw new ApiError(503, 'Email is unavailable', 'MAIL_DISABLED');
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    signal: AbortSignal.timeout(8000),
    headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.EMAIL_FROM, to: [to], subject, text }),
  });
  if (!res.ok) throw new ApiError(503, 'Email delivery unavailable', 'MAIL_ERROR');
}
module.exports = { enabled, deliver, outbox };
