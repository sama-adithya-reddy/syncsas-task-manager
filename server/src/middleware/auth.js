const ApiError = require('../utils/ApiError');
const { verifyToken } = require('../utils/jwt');
const User = require('../models/User');

/**
 * Requires a valid `Authorization: Bearer <jwt>` header. On success sets
 * req.user = { id, name, email } from the database: the user id used for every
 * ownership check comes from the verified token, never from the request body.
 */
async function requireAuth(req, _res, next) {
  try {
    const header = req.get('authorization') || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) throw ApiError.unauthorized();

    let payload;
    try {
      payload = verifyToken(token);
    } catch (err) {
      throw ApiError.unauthorized(err.name === 'TokenExpiredError' ? 'Session expired, please log in again' : 'Invalid token');
    }

    if (!payload.sub || !/^[a-f\d]{24}$/i.test(payload.sub)) throw ApiError.unauthorized('Invalid token');

    const user = await User.findById(payload.sub).lean();
    if (!user) throw ApiError.unauthorized('Account no longer exists');

    req.user = { id: user._id.toString(), name: user.name, email: user.email };
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { requireAuth };
