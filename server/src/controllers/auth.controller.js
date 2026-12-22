const { sessionCookie } = require('../middleware/auth');
const User = require('../models/User');
function response(req, res, result) {
  if (req.get('X-TaskFlow') === 'browser') {
    sessionCookie(res, result.token);
    return { user: result.user };
  }
  return result;
}
const authService = require('../services/auth.service');
const { sendSuccess } = require('../utils/apiResponse');

async function register(req, res) {
  const result = await authService.register(req.body);
  sendSuccess(res, { status: 201, data: response(req, res, result), message: 'Account created' });
}

async function login(req, res) {
  const result = await authService.login(req.body);
  sendSuccess(res, { data: response(req, res, result), message: 'Logged in' });
}

async function me(req, res) {
  const user = await authService.getProfile(req.user.id);
  sendSuccess(res, { data: { user } });
}

async function logout(req, res) {
  await User.updateOne({ _id: req.user.id }, { $pull: { sessions: req.sessionId } });
  sessionCookie(res);
  sendSuccess(res, { message: 'Logged out' });
}

module.exports = { register, login, me, logout };
