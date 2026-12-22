// bcryptjs is CPU-bound even through its async API. Limit hashing to two
// short-lived workers so concurrent sign-ins don't stall unrelated requests.
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');
const bcrypt = require('bcryptjs');
const ApiError = require('../utils/ApiError');
if (!isMainThread && workerData?.taskflowPassword) {
  const { operation, input, parameter } = workerData;
  parentPort.postMessage(
    operation === 'hash' ? bcrypt.hashSync(input, parameter) : bcrypt.compareSync(input, parameter),
  );
} else {
  const queue = [];
  let running = 0;
  function pump() {
    if (!queue.length || running >= 2) return;
    const { resolve, reject, data } = queue.shift();
    running++;
    let worker;
    try {
      worker = new Worker(__filename, { workerData: data, env: {} });
    } catch (error) {
      running--;
      reject(error);
      pump();
      return;
    }
    worker.once('message', resolve);
    worker.once('error', reject);
    worker.once('exit', (code) => {
      if (code !== 0) reject(ApiError.serviceUnavailable());
      running--;
      pump();
    });
  }
  function run(operation, input, parameter) {
    if (queue.length >= 64) throw ApiError.serviceUnavailable('Sign-in busy. Please retry shortly.');
    return new Promise((resolve, reject) => {
      queue.push({ resolve, reject, data: { taskflowPassword: true, operation, input, parameter } });
      pump();
    });
  }
  module.exports = { hash: (p, cost) => run('hash', p, cost), compare: (p, hash) => run('compare', p, hash) };
}
