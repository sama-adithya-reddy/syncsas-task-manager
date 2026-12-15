import { describe, expect, test } from 'vitest';
import { resolveApiBaseUrl } from '../api/client';

describe('resolveApiBaseUrl', () => {
  test('defaults to the same-origin /api path (Vite dev proxy)', () => {
    expect(resolveApiBaseUrl(undefined)).toBe('/api');
    expect(resolveApiBaseUrl('  ')).toBe('/api');
  });
  test('keeps a correct production URL unchanged', () => {
    expect(resolveApiBaseUrl('https://api.example.com/api')).toBe('https://api.example.com/api');
  });
  test('tolerates a trailing slash or a missing /api suffix', () => {
    expect(resolveApiBaseUrl('https://api.example.com/api/')).toBe('https://api.example.com/api');
    expect(resolveApiBaseUrl('https://api.example.com')).toBe('https://api.example.com/api');
    expect(resolveApiBaseUrl('https://api.example.com/')).toBe('https://api.example.com/api');
  });
});
