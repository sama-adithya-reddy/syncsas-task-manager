const { detectDomain, generateDescription, generateSubtasks, createMockProvider, topicFrom } = require('../../src/services/ai/mockProvider');

describe('mock AI provider', () => {
  test('detects a domain from title keywords', () => {
    expect(detectDomain('Fix login bug in API').name).toBe('software');
    expect(detectDomain('Write quarterly report').name).toBe('writing');
    expect(detectDomain('Prepare slides for pitch').name).toBe('presentation');
    expect(detectDomain('Study for exam').name).toBe('study');
    expect(detectDomain('Plan team offsite event').name).toBe('planning');
    expect(detectDomain('Buy groceries').name).toBe('general');
  });

  test('description references the task title and has a definition of done', () => {
    const text = generateDescription({ title: 'Write quarterly report', variant: 0 });
    expect(text).toContain('Write quarterly report');
    expect(text).toMatch(/Definition of done/);
  });

  test('description includes existing context when provided', () => {
    const text = generateDescription({ title: 'Write report', description: 'For the board meeting', variant: 0 });
    expect(text).toContain('For the board meeting');
  });

  test('different variants give different descriptions (regenerate)', () => {
    const a = generateDescription({ title: 'Deploy API to production', variant: 0 });
    const b = generateDescription({ title: 'Deploy API to production', variant: 1 });
    expect(a).not.toEqual(b);
  });

  test('returns the requested number of unique subtasks', () => {
    for (const count of [2, 5, 8]) {
      const list = generateSubtasks({ title: 'Build checkout feature', count, variant: 3 });
      expect(list).toHaveLength(count);
      expect(new Set(list).size).toBe(count);
    }
  });

  test('regenerating subtasks changes the selection', () => {
    const a = generateSubtasks({ title: 'Study for exam', count: 4, variant: 0 });
    const b = generateSubtasks({ title: 'Study for exam', count: 4, variant: 1 });
    expect(a).not.toEqual(b);
  });

  test('builds a readable topic phrase from the title', () => {
    expect(topicFrom('Prepare investor pitch presentation')).toBe('the investor pitch presentation');
    expect(topicFrom('Fix login bug in API')).toBe('the login bug in API');
    expect(topicFrom('Study for exam')).toBe('study for exam');
    expect(topicFrom('Set up CI')).toBe('set up CI');
    expect(topicFrom('Groceries')).toBe('groceries');
  });

  test('provider identifies itself as mock', async () => {
    const p = createMockProvider();
    expect(p.isMock).toBe(true);
    expect(p.name).toBe('mock');
    await expect(p.generateSubtasks({ title: 'Plan trip', count: 3, variant: 0 })).resolves.toHaveLength(3);
  });
});
