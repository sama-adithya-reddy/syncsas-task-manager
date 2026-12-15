const { loadEnv } = require('../../config/env');
const { createMockProvider } = require('./mockProvider');
const { createAnthropicProvider } = require('./anthropicProvider');
const ApiError = require('../../utils/ApiError');

let provider;

function getProvider() {
  if (provider) return provider;
  const env = loadEnv();
  provider =
    env.AI_PROVIDER === 'anthropic'
      ? createAnthropicProvider({ apiKey: env.ANTHROPIC_API_KEY, model: env.ANTHROPIC_MODEL })
      : createMockProvider({ latencyMs: env.NODE_ENV === 'test' ? 0 : env.MOCK_AI_LATENCY_MS });
  return provider;
}

/** Test helper to inject a provider (or reset with undefined). */
function setProvider(p) {
  provider = p;
}

function providerInfo() {
  const p = getProvider();
  return { provider: p.name, model: p.model, mock: p.isMock };
}

const clean = (s) => String(s).replace(/\s+/g, ' ').trim();

/**
 * Suggestions are only returned to the client; nothing is written to the
 * database here. Saving happens only when the user accepts and submits the task.
 */
async function suggestDescription(input) {
  const p = getProvider();
  const description = String(await p.generateDescription(input)).trim().slice(0, 5000);
  if (!description) throw new ApiError(502, 'The AI returned an empty description. Please retry.', 'AI_BAD_RESPONSE');
  return { description, ...providerInfo() };
}

async function suggestSubtasks(input) {
  const p = getProvider();
  const raw = await p.generateSubtasks(input);
  const seen = new Set();
  const subtasks = (Array.isArray(raw) ? raw : [])
    .map((s) => clean(s).replace(/^[-*\d.)\s]+/, '').slice(0, 200))
    .filter((s) => s && !seen.has(s.toLowerCase()) && seen.add(s.toLowerCase()))
    .slice(0, input.count);
  if (!subtasks.length) throw new ApiError(502, 'The AI returned no subtasks. Please retry.', 'AI_BAD_RESPONSE');
  return { subtasks, ...providerInfo() };
}

module.exports = { getProvider, setProvider, providerInfo, suggestDescription, suggestSubtasks };
