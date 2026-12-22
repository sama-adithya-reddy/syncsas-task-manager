const bcrypt = require('./passwords');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { signToken } = require('../utils/jwt');

const SALT_ROUNDS = 12;
// Compared against when the email doesn't exist, so login takes similar time
// whether or not the account exists (reduces user-enumeration via timing).
const DUMMY_HASH = require('bcryptjs').hashSync('dummy-password-for-timing', SALT_ROUNDS);

async function issue(user) {
  const id = require('node:crypto').randomUUID();
  const result = await User.updateOne(
    { _id: user._id, password: user.password },
    { $push: { sessions: { $each: [id], $slice: -10 } } },
  );
  if (!result.matchedCount) throw ApiError.unauthorized();
  return { user: user.toJSON(), token: signToken(user._id, id) };
}

async function register({ name, email, password }) {
  const hash = await bcrypt.hash(password, SALT_ROUNDS);
  const existing = await User.exists({ email });
  if (existing) throw ApiError.conflict('Registration unavailable for these details');

  let user;
  try {
    user = await User.create({ name, email, password: hash });
  } catch (err) {
    if (err?.code === 11000) throw ApiError.conflict('Registration unavailable for these details');
    throw err;
  }
  return issue(user);
}

async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+password');
  const ok = await bcrypt.compare(password, user ? user.password : DUMMY_HASH);
  if (!user || !ok || Buffer.byteLength(password) > 72) throw ApiError.unauthorized('Invalid email or password');
  return issue(user);
}

async function getProfile(userId) {
  const user = await User.findById(userId);
  if (!user) throw ApiError.unauthorized('Account no longer exists');
  return user.toJSON();
}

module.exports = { register, login, getProfile, SALT_ROUNDS };
