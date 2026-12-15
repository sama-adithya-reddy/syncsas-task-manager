const ApiError = require('../utils/ApiError');

/**
 * Validate a request part with a Zod schema. Parsed (coerced, trimmed) values
 * are stored on `req.validated[source]`; for `body` they also replace req.body.
 * Express 5 exposes req.query as a read-only getter, hence req.validated.
 */
function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source] ?? {});
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || source,
        message: issue.code === 'unrecognized_keys' ? `Unknown field(s): ${issue.keys.join(', ')}` : issue.message,
      }));
      return next(ApiError.badRequest(details[0]?.message || 'Validation failed', details));
    }
    req.validated = req.validated || {};
    req.validated[source] = result.data;
    if (source === 'body') req.body = result.data;
    return next();
  };
}

module.exports = validate;
