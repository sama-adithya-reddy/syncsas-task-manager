const ApiError = require('../utils/ApiError');
const { verifyToken } = require('../utils/jwt');
const User = require('../models/User');

/**
 * Validates the browser cookie or a bearer token against active device IDs. On success sets
 * req.user = { id, name, email } from the database: the user id used for every
 * ownership check comes from the verified token, never from the request body.
 */
async function requireAuth(req, _res, next) {
  try {
    const header = req.get('authorization') || '';
    const cookie = (req.get('cookie') || '').split(/; */).find((c) => c.startsWith(cookieName() + '='));
    const [scheme, token] = header ? header.split(' ') : ['Bearer', cookie?.split('=')[1]];
    if (!header && req.get('X-TaskFlow') !== 'browser') throw ApiError.unauthorized();
    if (scheme !== 'Bearer' || !token) throw ApiError.unauthorized();

    let payload;
    try {
      payload = verifyToken(token);
    } catch (err) {
      throw ApiError.unauthorized(
        err.name === 'TokenExpiredError' ? 'Session expired, please log in again' : 'Invalid token',
      );
    }

    if (!payload.sub || !/^[a-f\d]{24}$/i.test(payload.sub)) throw ApiError.unauthorized('Invalid token');

    if (typeof payload.jti !== 'string' || !payload.exp) throw ApiError.unauthorized();
    const user = await User.findOne({ _id: payload.sub, sessions: payload.jti }).lean();
    req.sessionId = payload.jti;
    if (!user) throw ApiError.unauthorized('Session no longer valid');

    req.user = { id: user._id.toString(), name: user.name, email: user.email, preferences: user.preferences };
    next();
  } catch (err) {
    next(err);
  }
}

function cookieName() {
  return process.env.NODE_ENV === 'production' ? '__Host-taskflow' : 'tf_session';
}
function sessionCookie(res, token) {
  const options = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/' };
  if (!token) return res.clearCookie(cookieName(), options);
  res.cookie(cookieName(), token, { ...options, expires: new Date(verifyToken(token).exp * 1000) });
}
module.exports = { requireAuth, sessionCookie };
