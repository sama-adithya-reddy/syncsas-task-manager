const { loadEnv } = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const { createApp } = require('./app');

async function start() {
  let env;
  try {
    env = loadEnv();
  } catch (err) {
    console.error('Configuration invalid. Check required settings and allowed origins.');
    console.error('Copy server/.env.example to server/.env and fill in the values.');
    process.exit(1);
  }

  try {
    await connectDB(env.MONGODB_URI);
    console.log(JSON.stringify({ event: 'database_connected' }));
  } catch (err) {
    console.error(JSON.stringify({ event: 'db_connect_failed' }));
    process.exit(1);
  }

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(
      `API listening on http://localhost:${env.PORT} (${env.NODE_ENV}, AI provider: ${env.AI_PROVIDER})`,
    );
  });

  server.requestTimeout = 30000;
  server.headersTimeout = 15000;
  for (const event of ['disconnected', 'reconnected', 'error'])
    require('mongoose').connection.on(event, () => console.log(JSON.stringify({ event: 'database_' + event })));
  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start();
