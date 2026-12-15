/** Escape user input so it can be safely embedded in a RegExp (prevents ReDoS/regex injection). */
module.exports = function escapeRegex(input) {
  return String(input).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};
