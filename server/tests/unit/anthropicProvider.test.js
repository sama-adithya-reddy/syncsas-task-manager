const Anthropic = require('@anthropic-ai/sdk');
const { createAnthropicProvider, mapError } = require('../../src/services/ai/anthropicProvider');

// No network: the SDK client is replaced with a stub.
function stubClient(impl) {
  const parse = jest.fn(impl);
  return { client: { beta: { messages: { parse } } }, parse };
}

describe('Anthropic provider (stubbed client)', () => {
  test('sends a structured-output request and returns the parsed description', async () => {
    const { client, parse } = stubClient(async () => ({ stop_reason: 'end_turn', parsed_output: { description: 'Do the thing well.' } }));
    const p = createAnthropicProvider({ client, model: 'claude-opus-5-5' });
    await expect(p.generateDescription({ title: 'Write report', variant: 0 })).resolves.toBe('Do the thing well.');

    const req = parse.mock.calls[0][0];
    expect(req.model).toBe('claude-opus-5-5');
    expect(req.output_config.format).toBeDefined();
    expect(req.messages[0].content).toContain('Write report');
    expect(p.isMock).toBe(false);
  });

  test('returns parsed subtasks', async () => {
    const { client } = stubClient(async () => ({ stop_reason: 'end_turn', parsed_output: { subtasks: ['A', 'B'] } }));
    const p = createAnthropicProvider({ client, model: 'm' });
    await expect(p.generateSubtasks({ title: 'Plan', count: 2, variant: 0 })).resolves.toEqual(['A', 'B']);
  });

  test('maps a refusal to a 422', async () => {
    const { client } = stubClient(async () => ({ stop_reason: 'refusal', parsed_output: null }));
    const p = createAnthropicProvider({ client, model: 'm' });
    await expect(p.generateDescription({ title: 'x', variant: 0 })).rejects.toMatchObject({ statusCode: 422, code: 'AI_REFUSED' });
  });

  test('maps an unparseable response to a 502', async () => {
    const { client } = stubClient(async () => ({ stop_reason: 'max_tokens', parsed_output: null }));
    const p = createAnthropicProvider({ client, model: 'm' });
    await expect(p.generateDescription({ title: 'x', variant: 0 })).rejects.toMatchObject({ statusCode: 502 });
  });

  test('maps SDK errors without leaking provider details', () => {
    const conn = new Anthropic.APIConnectionError({ message: 'socket hang up' });
    expect(mapError(conn)).toMatchObject({ statusCode: 503, code: 'AI_UNAVAILABLE' });
    expect(mapError(new Error('boom'))).toMatchObject({ statusCode: 502, code: 'AI_PROVIDER_ERROR' });
  });
});
