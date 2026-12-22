const mongoose = require('mongoose');
const ApiError = require('../utils/ApiError');

function notFound(req, _res, next) {
  next(ApiError.notFound('Route not found'));
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  let error = err;

  if (err?.type === 'entity.parse.failed') {
    error = ApiError.badRequest('Malformed JSON in request body');
  } else if (err?.type === 'entity.too.large') {
    error = new ApiError(413, 'Request body too large', 'PAYLOAD_TOO_LARGE');
  } else if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    error = ApiError.badRequest(details[0]?.message || 'Validation failed', details);
  } else if (err instanceof mongoose.Error.CastError) {
    error = ApiError.notFound('Resource not found');
  } else if (err?.code === 11000) {
    error = ApiError.conflict('A record with that value already exists');
  } else if (!(err instanceof ApiError)) {
    // Unknown error: log it, but don't leak internals to the client.
    if (process.env.NODE_ENV !== 'test')
      console.error(JSON.stringify({ event: 'request_failed', requestId: req.id }));
    error = new ApiError(500, 'Something went wrong. Please try again.', 'INTERNAL_ERROR');
  }

  const body = { success: false, error: { code: error.code, message: error.message } };
  if (error.details) body.error.details = error.details;
  res.status(error.statusCode).json(body);
}

module.exports = { notFound, errorHandler };
