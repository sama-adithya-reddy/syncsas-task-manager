const request = require('supertest');
const path = require('node:path');
const fs = require('node:fs');
const { createApp } = require('../../src/app');
const { resetEnvCache } = require('../../src/config/env');

let clientDir;
let app;
beforeAll(() => {
  process.env.SERVE_CLIENT = 'true';
  resetEnvCache();
  clientDir = fs.mkdtempSync(path.join(__dirname, 'fixture-'));
  fs.writeFileSync(path.join(clientDir, 'index.html'), '<main>TaskFlow</main>');
  fs.writeFileSync(path.join(clientDir, 'app.js'), 'void 0');
  app = createApp({ clientDir });
});
afterAll(() => {
  for (const name of ['index.html', 'app.js']) fs.unlinkSync(path.join(clientDir, name));
  fs.rmdirSync(clientDir);
  process.env.SERVE_CLIENT = 'false';
  resetEnvCache();
});

test('serves the SPA on landing and deep links', async () => {
  for (const url of ['/', '/dashboard', '/login']) {
    await request(app).get(url).expect(200, '<main>TaskFlow</main>').expect('Cache-Control', 'no-store');
  }
});
test('static files, missing chunks and API errors stay distinct', async () => {
  await request(app).get('/app.js').expect(200, 'void 0');
  await request(app).get('/assets/missing.js').expect(404);
  await request(app).get('/assets/missing').expect(404);
  await request(app).get('/tasks').accept('json').expect(404);
  await request(app).get('/api/ready').expect(503).expect('Content-Type', /json/).expect('Cache-Control', 'no-store');
  await request(app).get('/api/other').expect('Content-Type', /json/);
  await request(app).post('/dashboard').expect(404);
});
test('missing build fails startup', () => {
  expect(() => createApp({ clientDir: path.join(clientDir, 'missing') })).toThrow('Build the client');
});

test('API-only mode works without a client build', async () => {
  process.env.SERVE_CLIENT = 'false';
  resetEnvCache();
  try {
    const api = createApp({ clientDir: path.join(clientDir, 'missing') });
    await request(api).get('/').expect(200).expect('Content-Type', /json/);
    await request(api).get('/tasks').expect(404);
  } finally {
    process.env.SERVE_CLIENT = 'true';
    resetEnvCache();
  }
});
