const { loadEnv, resetEnvCache } = require('../../src/config/env');

describe('environment validation', () => {
  const original = { ...process.env };

  afterEach(() => {
    process.env = { ...original };
    resetEnvCache();
  });

  test('production rejects local temporary storage and insecure origins', () => {
    resetEnvCache();
    Object.assign(process.env, {
      NODE_ENV: 'production',
      MONGODB_URI: 'mongodb://127.0.0.1:27017/demo',
      CLIENT_URL: 'http://example.test',
    });
    expect(() => loadEnv()).toThrow(/MONGODB_URI[\s\S]*CLIENT_URL/);
  });
  test('loads test configuration', () => {
    resetEnvCache();
    const env = loadEnv();
    expect(env.NODE_ENV).toBe('test');
    expect(env.AI_PROVIDER).toBe('mock');
    expect(env.CLIENT_ORIGINS).toEqual(['http://localhost:5173']);
  });

  test('requires MONGODB_URI and a long JWT_SECRET outside tests', () => {
    resetEnvCache();
    process.env.NODE_ENV = 'production';
    delete process.env.MONGODB_URI;
    process.env.JWT_SECRET = 'short';
    expect(() => loadEnv()).toThrow(/MONGODB_URI[\s\S]*JWT_SECRET/);
  });

  test('rejects the placeholder JWT secret from .env.example', () => {
    resetEnvCache();
    process.env.NODE_ENV = 'production';
    process.env.MONGODB_URI = 'mongodb://localhost/x';
    process.env.JWT_SECRET = 'replace-with-a-long-random-string-of-at-least-32-characters';
    expect(() => loadEnv()).toThrow(/placeholder/);
  });

  test('requires an API key when the anthropic provider is selected', () => {
    resetEnvCache();
    process.env.AI_PROVIDER = 'anthropic';
    delete process.env.ANTHROPIC_API_KEY;
    expect(() => loadEnv()).toThrow(/ANTHROPIC_API_KEY/);
  });

  test('splits multiple CORS origins', () => {
    resetEnvCache();
    process.env.CLIENT_URL = 'https://a.example.com/, https://b.example.com';
    expect(loadEnv().CLIENT_ORIGINS).toEqual(['https://a.example.com', 'https://b.example.com']);
  });
});
