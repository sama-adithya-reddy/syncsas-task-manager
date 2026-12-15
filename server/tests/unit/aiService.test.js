const ai = require('../../src/services/ai');

describe('AI service', () => {
  afterEach(() => ai.setProvider(undefined));

  test('defaults to the mock provider when AI_PROVIDER=mock', () => {
    expect(ai.providerInfo()).toEqual({ provider: 'mock', model: 'mock-rule-based-v1', mock: true });
  });

  test('cleans, de-duplicates and caps provider subtasks', async () => {
    ai.setProvider({
      name: 'fake',
      model: 'fake-1',
      isMock: false,
      generateSubtasks: async () => ['1. Do A', '- do a', '  Do   B  ', '', 'Do C', 'Do D'],
    });
    const out = await ai.suggestSubtasks({ title: 'x', count: 3 });
    expect(out.subtasks).toEqual(['Do A', 'Do B', 'Do C']);
    expect(out.mock).toBe(false);
  });

  test('rejects an empty description from the provider', async () => {
    ai.setProvider({ name: 'fake', model: 'f', isMock: false, generateDescription: async () => '   ' });
    await expect(ai.suggestDescription({ title: 'abc' })).rejects.toMatchObject({ statusCode: 502, code: 'AI_BAD_RESPONSE' });
  });

  test('rejects when the provider returns no subtasks', async () => {
    ai.setProvider({ name: 'fake', model: 'f', isMock: false, generateSubtasks: async () => [] });
    await expect(ai.suggestSubtasks({ title: 'abc', count: 3 })).rejects.toMatchObject({ statusCode: 502 });
  });
});
