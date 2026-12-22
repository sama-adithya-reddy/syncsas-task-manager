require('dotenv').config({ path: require('path').join(__dirname, '../.env'), quiet: true });
if (process.env.NODE_ENV === 'production' || process.env.RENDER)
  throw Error('Temporary storage disabled in production');
process.env.NODE_ENV = 'development';
process.env.AI_PROVIDER = 'mock';
process.env.RESEND_API_KEY = '';
process.env.EMAIL_FROM = '';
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
  console.log('Temporary MongoDB started. Data is discarded on shutdown.');
  const stop = async () => {
    await mongod.stop();
  };
  process.on('exit', stop);
  require('../src/server');
})();
