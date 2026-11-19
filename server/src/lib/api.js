// Thin wrapper over fetch for our JSON API. Every failure becomes an ApiError
// with the same fields the server sends: { status, code, message, fields }.
export class ApiError extends Error {
  constructor(status, code, message, fields) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export async function apiGet(path, signal) {
  let response;
  try {
    response = await fetch(path, {
      signal,
      headers: { Accept: 'application/json' },
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError(
      0,
      'network_error',
      'Could not reach the server. Check your connection and try again.',
    );
  }

  // An aborted request can fail while the body is still being read: let that
  // propagate instead of treating it as an empty answer.
  const body = await response.json().catch((error) => {
    if (error.name === 'AbortError') throw error;
    return null;
  });

  if (!response.ok) {
    const info = body?.error;
    throw new ApiError(
      response.status,
      info?.code ?? 'error',
      info?.message ?? 'Something went wrong. Try again.',
      info?.fields,
    );
  }
  if (body === null) {
    throw new ApiError(
      response.status,
      'bad_response',
      'The server sent an unreadable answer.',
    );
  }
  return body;
}
