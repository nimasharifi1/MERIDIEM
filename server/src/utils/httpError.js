/*
  An error we throw on purpose, carrying the HTTP status and a stable code the
  frontend can rely on:

    throw new HttpError(404, 'product_not_found', 'That product does not exist.')
    throw new HttpError(422, 'validation_failed', 'Check the highlighted fields.', { email: 'Invalid email.' })

  `fields` is optional: field name → message, used for form validation errors.
*/
export class HttpError extends Error {
  constructor(status, code, message, fields) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}
