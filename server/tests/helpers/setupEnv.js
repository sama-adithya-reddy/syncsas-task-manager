process.env.SERVE_CLIENT = 'false';
delete process.env.MONGODB_URI;
delete process.env.RESEND_API_KEY;
delete process.env.EMAIL_FROM;
// Runs before each test file: deterministic test configuration.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-that-is-definitely-longer-than-32-chars';
process.env.AI_PROVIDER = 'mock';
process.env.AUTH_RATE_LIMIT_MAX = '1000';
process.env.AI_RATE_LIMIT_MAX = '1000';
process.env.CLIENT_URL = 'http://localhost:5173';
delete process.env.ANTHROPIC_API_KEY;
