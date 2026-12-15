const authService = require('../services/auth.service');
const { sendSuccess } = require('../utils/apiResponse');

async function register(req, res) {
  const result = await authService.register(req.body);
  sendSuccess(res, { status: 201, data: result, message: 'Account created' });
}

async function login(req, res) {
  const result = await authService.login(req.body);
  sendSuccess(res, { data: result, message: 'Logged in' });
}

async function me(req, res) {
  const user = await authService.getProfile(req.user.id);
  sendSuccess(res, { data: { user } });
}

// JWTs are stateless: the client discards its token. This endpoint exists so
// the client has a single place to call (and so server-side revocation could be
// added later without changing the client).
async function logout(_req, res) {
  sendSuccess(res, { message: 'Logged out' });
}

module.exports = { register, login, me, logout };
