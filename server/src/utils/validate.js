import { HttpError } from './httpError.js';

// Runs a zod schema over untrusted input. On failure it throws our standard
// 422 error with one message per field; on success it returns the cleaned data.
export function parse(schema, data) {
  const result = schema.safeParse(data);
  if (result.success) return result.data;

  const fields = {};
  for (const issue of result.error.issues) {
    fields[issue.path.join('.') || '_'] ??= issue.message;
  }
  throw new HttpError(
    422,
    'validation_failed',
    'The request is not valid.',
    fields,
  );
}
