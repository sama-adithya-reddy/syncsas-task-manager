const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { connectDB } = require('../../src/config/db');
const { manageIndexes } = require('../../scripts/manage-indexes');
const User = require('../../src/models/User');
const Task = require('../../src/models/Task');

let server, client, db;
beforeAll(async () => {
  server = await MongoMemoryServer.create();
  client = await mongoose.mongo.MongoClient.connect(server.getUri());
  db = client.db('taskflow');
});
afterAll(async () => {
  await client?.close();
  await server?.stop();
});

test.each(['production', 'development', 'test'])('startup options in %s', async (mode) => {
  const original = process.env.NODE_ENV;
  const connect = jest.spyOn(mongoose, 'connect').mockResolvedValue(mongoose);
  try {
    process.env.NODE_ENV = mode;
    await connectDB(server.getUri());
    const options = connect.mock.calls[0][1];
    expect(options.autoIndex).toBe(mode !== 'production');
    if (mode === 'production') expect(options.autoCreate).toBe(false);
  } finally {
    process.env.NODE_ENV = original;
    connect.mockRestore();
  }
});

test('rejects other databases and absent collections without creating them', async () => {
  await expect(manageIndexes(client.db('other'), true)).rejects.toThrow('Wrong database');
  await expect(manageIndexes(db, true)).rejects.toThrow('Collection check');
  expect(await db.listCollections().toArray()).toEqual([]);
});

test('dry run, safe creation, equivalent names and repeat runs match model definitions', async () => {
  const users = await db.createCollection('users');
  const tasks = await db.createCollection('tasks');
  await users.createIndex({ email: 1 }, { unique: true });
  await tasks.createIndex({ user: 1, createdAt: -1 });
  const snapshot = () => Promise.all([users.indexes(), tasks.indexes()]);
  const before = await snapshot();
  expect(await manageIndexes(db)).toBe(3);
  expect(await snapshot()).toEqual(before);
  expect(await manageIndexes(db, true)).toBe(3);
  const after = await snapshot();
  for (const [i, model] of [User, Task].entries()) {
    expect(after[i]).toEqual(expect.arrayContaining(before[i]));
    for (const [key, options] of model.schema.indexes().filter(([k]) => k['reset.digest'] || k['verify.digest'] || k._id)) {
      const item = after[i].find(idx => JSON.stringify(idx.key) === JSON.stringify(key));
      expect(item).toMatchObject(options);
      expect(item.unique).toBeFalsy();
    }
  }
  expect(await manageIndexes(db, true)).toBe(0);
  expect(await snapshot()).toEqual(after);
});

test('custom names count as equivalent and late conflicts block all writes', async () => {
  const users = db.collection('users');
  const tasks = db.collection('tasks');
  const list = jest.spyOn(db, 'collection').mockImplementation(n => n === 'users' ? users : tasks);
  const userList = jest.spyOn(users, 'listIndexes').mockReturnValue({
    toArray: async () => [{ name: 'custom', key: { 'reset.digest': 1 }, sparse: true }],
  });
  const taskList = jest.spyOn(tasks, 'listIndexes').mockReturnValue({ toArray: async () => [] });
  const create = jest.spyOn(users, 'createIndex').mockResolvedValue('unused');
  try {
    expect(await manageIndexes(db)).toBe(2);
    for (const conflict of [
      { key: { other: 1 }, name: 'user_1_createdAt_-1__id_-1' },
      { key: { user: 1, createdAt: 1, _id: -1 } },
      { key: { user: 1, createdAt: -1, _id: -1 }, unique: true },
    ]) {
      taskList.mockReturnValue({ toArray: async () => [conflict] });
      await expect(manageIndexes(db, true)).rejects.toThrow('Index conflict');
    }
    expect(create).not.toHaveBeenCalled();
  } finally {
    for (const spy of [create, taskList, userList, list]) spy.mockRestore();
  }
});
