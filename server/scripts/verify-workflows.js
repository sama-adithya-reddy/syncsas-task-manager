// No input URI or target URL. Each run owns its temporary data and loopback listener.
const { fork } = require('node:child_process');
const { once } = require('node:events');
const { mkdtemp, rm } = require('node:fs/promises');
const path = require('node:path');
const { MongoMemoryServer } = require('mongodb-memory-server');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { performance } = require('node:perf_hooks');
const password = randomBytes(16).toString('hex') + 'Aa1';
const secret = randomBytes(48).toString('hex');
const credentials = (i) => ({ name: 'Demo ' + i, email: 'demo' + i + '@example.test', password });
const calendar = '/tasks?from=2026-12-01T00:00:00.000Z&before=2027-01-01T00:00:00.000Z';
const task = (i) => ({
  title: 'Report ' + i,
  deadline: '2026-12-10T12:00:00.000Z',
  category: 'Project',
  priority: 'high',
});

async function serve() {
  const { connectDB, disconnectDB } = require('../src/config/db');
  const db = await connectDB(process.env.MONGODB_URI);
  console.log(
    'DB at boot',
    await db.collection('users').countDocuments(),
    await db.collection('tasks').countDocuments(),
  );
  const app = require('../src/app').createApp();
  const server = app.listen(0, '127.0.0.1', () => process.send(server.address().port));
  process.on('message', async (msg) => {
    if (msg === 'stop') {
      server.close(async () => {
        await db.db.admin().command({ fsync: 1 });
        await disconnectDB();
        process.exit(0);
      });
      server.closeIdleConnections();
    } else if (msg === 'metrics') process.send({ cpu: process.cpuUsage(), rss: process.memoryUsage().rss });
    else if (msg === 'seed') {
      // Use the same cost as signup. Unique identities share one synthetic fixture password.
      const hash = await require('bcryptjs').hash(process.env.FIXTURE_PASSWORD, 12);
      await require('../src/models/User').insertMany(
        Array.from({ length: 100 }, (_, i) => ({ ...credentials(i), password: hash })),
      );
      process.send('seeded');
    } else if (msg === 'plan') {
      const collection = db.collection('tasks');
      const sample = await collection.findOne();
      const result = await collection
        .find({ user: sample.user })
        .sort({ createdAt: -1, _id: -1 })
        .limit(10)
        .explain('executionStats');
      const { nReturned, totalDocsExamined, totalKeysExamined, executionTimeMillis } = result.executionStats;
      process.send({ nReturned, totalDocsExamined, totalKeysExamined, executionTimeMillis });
    }
  });
}
async function run() {
  const dbPath = await mkdtemp(path.resolve(__dirname, '../node_modules/workflows-'));
  try {
    for (const phase of process.argv.includes('--load') ? ['load'] : ['write', 'restart']) {
      const mongo = await MongoMemoryServer.create({ instance: { dbPath, storageEngine: 'wiredTiger' } });
      const child = fork(__filename, ['--worker'], {
        env: {
          ...process.env,
          NODE_ENV: 'test',
          AI_PROVIDER: 'mock',
          JWT_SECRET: secret,
          AUTH_RATE_LIMIT_MAX: '1000',
          API_RATE_LIMIT_MAX: '5000',
          MONGODB_URI: mongo.getUri('isolated'),
          FIXTURE_PASSWORD: password,
          CLIENT_URL: 'http://localhost:5173',
          EMAIL_FROM: '',
          RESEND_API_KEY: '',
        },
      });
      const ask = async (command) => {
        child.send(command);
        return (await once(child, 'message'))[0];
      };
      try {
        const port = await Promise.race([
          once(child, 'message').then(([p]) => p),
          once(child, 'exit').then(() => {
            throw Error('child stopped');
          }),
        ]);
        const durations = [];
        async function call(method, route, token, body) {
          const start = performance.now();
          const response = await fetch('http://127.0.0.1:' + port + '/api' + route, {
            method,
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { Authorization: 'Bearer ' + token } : {}),
            },
            body: body && JSON.stringify(body),
            signal: AbortSignal.timeout(30000),
          });
          const json = await response.json();
          durations.push({ duration: performance.now() - start, ok: response.ok, route });
          if (!response.ok) throw Error(method + ' ' + route + ' ' + response.status);
          return json.data;
        }
        if (phase === 'load') {
          await ask('seed');
          for (const n of [5, 10, 25, 50, 100]) {
            durations.length = 0;
            const begin = await ask('metrics'),
              start = performance.now();
            const results = await Promise.allSettled(
              Array.from({ length: n }, async (_, i) => {
                const { token } = await call('POST', '/auth/login', null, credentials(i));
                await call('GET', '/dashboard/stats', token);
                await call('GET', '/tasks', token);
                const t = await call('POST', '/tasks', token, task(i));
                await call('PATCH', '/tasks/' + t.id, token, { status: 'in_progress' });
                await call('GET', '/tasks?priority=high', token);
                await call('GET', calendar, token);
                await call('PATCH', '/tasks/' + t.id, token, { status: 'completed' });
              }),
            );
            const elapsed = performance.now() - start,
              end = await ask('metrics');
            const times = durations.map((x) => x.duration).sort((a, b) => a - b);
            const avg = (a) => Math.round(a.reduce((s, x) => s + x, 0) / a.length);
            const p95 = times[Math.ceil(times.length * 0.95) - 1];
            for (const result of results) if (result.status === 'rejected') console.log(result.reason.message);
            const failures = results.filter((r) => r.status === 'rejected').length;
            console.log(
              JSON.stringify({
                n,
                requests: times.length,
                avg: avg(times),
                median: times[Math.ceil(times.length / 2) - 1],
                p95: Math.round(p95),
                max: Math.round(times.at(-1)),
                loginMean: avg(durations.filter((x) => x.route === '/auth/login').map((x) => x.duration)),
                failures,
                rps: +((times.length * 1000) / elapsed).toFixed(2),
                cpu: Math.round(
                  (end.cpu.user + end.cpu.system - begin.cpu.user - begin.cpu.system) / elapsed / 10,
                ),
                rssMiB: Math.round(end.rss / 1048576),
              }),
            );
            if (failures || p95 > 12000 || times.at(-1) > 20000 || end.rss > 512 * 1048576) {
              console.log('Stopped at local safety threshold');
              break;
            }
          }
          console.log(await ask('plan'));
        } else
          for (const i of [1, 2]) {
            const { token, user } = await call(
              'POST',
              phase === 'write' ? '/auth/register' : '/auth/login',
              null,
              credentials(i),
            );
            if (phase === 'write') {
              const created = await call('POST', '/tasks', token, task(i));
              if (i === 1) await call('PATCH', '/tasks/' + created.id, token, { status: 'completed' });
              await call('PATCH', '/auth/profile', token, { preferences: { theme: i === 1 ? 'dark' : 'light' } });
            } else {
              assert.equal(user.preferences.theme, i === 1 ? 'dark' : 'light');
              const stats = await call('GET', '/dashboard/stats', token);
              assert.equal(stats.total, 1);
              assert.equal(stats.completed, i === 1 ? 1 : 0);
              for (const route of ['/tasks', calendar]) {
                const rows = await call('GET', route, token);
                assert.deepEqual(
                  rows.map((t) => t.title),
                  [task(i).title],
                );
                assert.equal(rows[0].user, user.id);
                assert.equal(rows.filter((t) => t.completedAt).length, stats.completed);
              }
            }
            console.log(phase, 'account', i, 'OK');
          }
      } finally {
        if (child.connected) {
          child.send('stop');
          await once(child, 'exit');
        }
        await mongo.stop({ doCleanup: false });
      }
    }
  } finally {
    await rm(dbPath, { recursive: true });
  }
}
(process.argv.includes('--worker') ? serve() : run()).catch((error) => {
  console.error('Workflow failed', error.message);
  process.exit(1);
});
