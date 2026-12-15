/**
 * Every successful response has the shape:
 *   { success: true, data, message?, meta? }
 * Every error response (see middleware/errorHandler.js) has the shape:
 *   { success: false, error: { code, message, details? } }
 */
function sendSuccess(res, { status = 200, data = null, message, meta } = {}) {
  const body = { success: true, data };
  if (message) body.message = message;
  if (meta) body.meta = meta;
  return res.status(status).json(body);
}

module.exports = { sendSuccess };
