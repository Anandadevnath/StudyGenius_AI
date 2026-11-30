/**
 * validators/index.js — Express middleware helpers for Zod schemas.
 */

'use strict';

/**
 * Parses and validates the request body against a Zod schema. On success the
 * parsed (trimmed/coerced) value replaces req.body; on failure a 400 error is
 * passed to the central error handler.
 * @param {import('zod').ZodType} schema
 * @returns {import('express').RequestHandler}
 */
function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const issue = result.error.issues[0];
      const path = issue?.path?.length ? issue.path.join('.') : 'body';
      const err = new Error(`${path}: ${issue?.message ?? 'invalid value'}`);
      err.status = 400;
      err.code = 'VALIDATION_ERROR';
      return next(err);
    }
    req.body = result.data;
    return next();
  };
}

module.exports = { validateBody };