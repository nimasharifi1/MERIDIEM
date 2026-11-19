import config from '../config.js';
import { HttpError } from '../utils/httpError.js';

// Runs when no route matched an /api request.
export function notFound(req, res, next) {
  next(new HttpError(404, 'not_found', 'Route not found.'));
}

/*
  Turns every error into the same JSON shape:
    { "error": { "code": "...", "message": "...", "fields": { ... } } }

  Express recognizes an error handler by its four parameters, so `next`
  must stay in the signature even when unused.

  Unexpected errors (anything that is not an HttpError) become a generic 500.
  Their details are logged on the server and NOT sent to the browser in
  production, because error text can reveal file paths and internals.
*/
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  let status = 500;
  let code = 'server_error';
  let message = 'Something went wrong on our side.';
  let fields;

  if (err instanceof HttpError) {
    status = err.status;
    code = err.code;
    message = err.message;
    fields = err.fields;
  } else if (err.type === 'entity.parse.failed') {
    // express.json() could not parse the request body.
    status = 400;
    code = 'invalid_json';
    message = 'The request body is not valid JSON.';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    code = 'payload_too_large';
    message = 'The request body is too large.';
  }

  if (status >= 500) {
    console.error(`[error] ${req.method} ${req.originalUrl}`, err);
  }

  res.status(status).json({
    error: {
      code,
      message,
      ...(fields ? { fields } : {}),
      ...(status >= 500 && !config.isProduction ? { detail: err.message } : {}),
    },
  });
}
