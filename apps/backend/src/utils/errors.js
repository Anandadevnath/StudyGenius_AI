'use strict';

/** Error carrying an HTTP status and a machine-readable code for the error handler. */
class HttpError extends Error {
  constructor(message, status, code) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
  }
}

module.exports = { HttpError };
