/**
 * Local development without MongoDB installed: starts an in-memory MongoDB
 * (mongodb-memory-server) and then the API against it.
 * DATA IS LOST WHEN THE PROCESS STOPS. For persistent data, set MONGODB_URI
 * (local MongoDB or Atlas) and use `npm run dev`.
 */
const { MongoMemoryServer } = require('mongodb-memory-server');

(async () => {
  const mongod = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongod.getUri('taskflow-ai');
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'local-dev-only-secret-not-for-production-use-0123456789';
  console.log(`In-memory MongoDB started at ${process.env.MONGODB_URI} (data is NOT persisted)`);
  const stop = async () => {
    await mongod.stop();
  };
  process.on('exit', stop);
  require('../src/server');
})();
