const bcrypt = require('bcryptjs');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { signToken } = require('../utils/jwt');

const SALT_ROUNDS = 12;
// Compared against when the email doesn't exist, so login takes similar time
// whether or not the account exists (reduces user-enumeration via timing).
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', SALT_ROUNDS);

async function register({ name, email, password }) {
  const existing = await User.exists({ email });
  if (existing) throw ApiError.conflict('An account with this email already exists');

  const hash = await bcrypt.hash(password, SALT_ROUNDS);
  let user;
  try {
    user = await User.create({ name, email, password: hash });
  } catch (err) {
    if (err?.code === 11000) throw ApiError.conflict('An account with this email already exists');
    throw err;
  }
  return { user: user.toJSON(), token: signToken(user._id) };
}

async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+password');
  const ok = await bcrypt.compare(password, user ? user.password : DUMMY_HASH);
  if (!user || !ok) throw ApiError.unauthorized('Invalid email or password');
  return { user: user.toJSON(), token: signToken(user._id) };
}

async function getProfile(userId) {
  const user = await User.findById(userId);
  if (!user) throw ApiError.unauthorized('Account no longer exists');
  return user.toJSON();
}

module.exports = { register, login, getProfile, SALT_ROUNDS };
