// Restart two isolated mongod instances against the same temporary WiredTiger directory.
// Never use a configured URI or an existing database directory for this check.
const { mkdtemp, rm } = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { connectDB, disconnectDB } = require('../src/config/db');

async function verify() {
  const dbPath = await mkdtemp(path.resolve(__dirname, '../node_modules/persistence-check-'));
  try {
    for (const writing of [true, false]) {
      const server = await MongoMemoryServer.create({ instance: { dbPath, storageEngine: 'wiredTiger' } });
      try {
        const connection = await connectDB(server.getUri('restart_test'));
        const probes = connection.collection('probes');
        if (writing) await probes.insertOne({ label: 'restart' });
        else assert.equal(await probes.countDocuments({ label: 'restart' }), 1);
      } finally {
        await disconnectDB();
        await server.stop({ doCleanup: false });
      }
    }
    console.log('WiredTiger restart check passed');
  } finally {
    await rm(dbPath, { recursive: true });
  }
}

verify().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
