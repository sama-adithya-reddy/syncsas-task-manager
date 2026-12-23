const mongoose = require('mongoose');

mongoose.set('strictQuery', true);

async function connectDB(uri) {
  if (process.env.NODE_ENV === 'test' && !/^mongodb:\/\/(127\.0\.0\.1|localhost):\d+\//.test(uri))
    throw Error('Tests require loopback');
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
    maxPoolSize: 20,
    minPoolSize: 0,
    waitQueueTimeoutMS: 5000,
    connectTimeoutMS: 10000,
    socketTimeoutMS: 25000,
    autoIndex: process.env.NODE_ENV !== 'production',
    // Creating a collection would also create its default _id index.
    ...(process.env.NODE_ENV === 'production' ? { autoCreate: false } : {}),
  });
  return mongoose.connection;
}

async function disconnectDB() {
  await mongoose.disconnect();
}

const STATES = ['disconnected', 'connected', 'connecting', 'disconnecting'];

function dbState() {
  return STATES[mongoose.connection.readyState] || 'unknown';
}

module.exports = { connectDB, disconnectDB, dbState };
