/**
 * Runs once before all test files. Makes sure the MongoDB binary used by
 * mongodb-memory-server is downloaded *before* any test hook starts, so a
 * first-time download (hundreds of MB) can't exceed a beforeAll timeout.
 */
const { MongoBinary } = require('mongodb-memory-server');

module.exports = async function globalSetup() {
  const binary = await MongoBinary.getPath();
  if (!binary) throw new Error('Could not locate or download a MongoDB binary for tests');
};
