const jwt = require('jsonwebtoken');
const { loadEnv } = require('../config/env');

function signToken(userId, jti) {
  const env = loadEnv();
  return jwt.sign({ sub: String(userId), jti }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
    algorithm: 'HS256',
  });
}

/** Returns the decoded payload, or throws if the token is invalid/expired. */
function verifyToken(token) {
  const env = loadEnv();
  return jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
}

module.exports = { signToken, verifyToken };
