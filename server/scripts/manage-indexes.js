const mongoose = require('mongoose');
const { isDeepStrictEqual } = require('node:util');

// Keep this allowlist independent of future schema additions.
const approved = [
  ['users', { 'reset.digest': 1 }, { sparse: true }],
  ['users', { 'verify.digest': 1 }, { sparse: true }],
  ['tasks', { user: 1, createdAt: -1, _id: -1 }, {}],
];

async function manageIndexes(db, apply = false) {
  if (db.databaseName !== 'taskflow') throw new Error('Wrong database');
  const pending = [];
  // Preflight every collection before issuing any create command.
  for (const collection of ['users', 'tasks']) {
    const [info] = await db.listCollections({ name: collection }).toArray();
    if (info?.type !== 'collection' || info.options?.collation) {
      console.error('Missing or unsupported collection:', collection);
      throw new Error('Collection check failed');
    }
    const target = db.collection(collection);
    const indexes = await target.listIndexes().toArray();
    for (const [owner, key, options] of approved) {
      if (owner !== collection) continue;
      const name = Object.entries(key).flat().join('_');
      let found = false;
      for (const index of indexes) {
        const sameFields = isDeepStrictEqual(Object.keys(index.key).sort(), Object.keys(key).sort());
        if (!sameFields && index.name !== name) continue;
        const { key: actual, name: existingName, v, ns, background, ...settings } = index;
        if (!isDeepStrictEqual(Object.entries(actual), Object.entries(key)) ||
            !isDeepStrictEqual(settings, options)) {
          console.error('Conflicting index for', collection, name);
          throw new Error('Index conflict');
        }
        found = true;
      }
      console.log(found ? 'Present:' : 'Missing:', collection, name);
      if (!found) pending.push({ target, key, options, name });
    }
  }
  if (apply === true) {
    for (const { target, key, options, name } of pending) {
      await target.createIndex(key, { ...options, name });
      console.log('Created:', name);
    }
  }
  return pending.length;
}

async function main(args) {
  if (args.length > 1 || (args.length && args[0] !== '--apply')) {
    console.error('Usage: node server/scripts/manage-indexes.js [--apply]');
    process.exitCode = 1;
    return;
  }
  const apply = args[0] === '--apply';
  const { MONGODB_URI } = require('../src/config/env').loadEnv();
  const uri = new URL(MONGODB_URI);
  if (uri.protocol !== 'mongodb+srv:' || !uri.hostname.endsWith('.mongodb.net') ||
      uri.pathname !== '/taskflow' || /(?:tls|ssl)=false|tlsAllowInvalid|tlsInsecure/i.test(uri.search)) {
    console.error('Expected a secure Atlas SRV connection to taskflow.');
    throw new Error('Invalid target');
  }
  // Native driver only. No Mongoose connection, model initialization or fallback.
  const client = new mongoose.mongo.MongoClient(MONGODB_URI, {
    tls: true, serverSelectionTimeoutMS: 10000, readPreference: 'primary',
  });
  try {
    await client.connect();
    const count = await manageIndexes(client.db(), apply);
    console.log(apply ? 'Apply complete. Created:' : 'Dry run complete. No changes. Missing:', count);
  } finally {
    await client.close();
  }
}

if (require.main === module) {
  main(process.argv.slice(2)).catch(() => {
    console.error('Index check or creation failed. Check environment, access and index definitions. Recheck before retrying.');
    process.exitCode = 1;
  });
}

module.exports = { manageIndexes };
