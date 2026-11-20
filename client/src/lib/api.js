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

async function request(method, path, { body, signal } = {}) {
  let response;
  try {
    response = await fetch(path, {
      method,
      signal,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        // The server requires this on anything that changes data (CSRF defense).
        ...(method !== 'GET' ? { 'X-Requested-With': 'meridiem' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError(
      0,
      'network_error',
      'Could not reach the server. Check your connection and try again.',
    );
  }

  if (response.status === 204) return null; // success with no body, for example logout

  // An aborted request can fail while the body is still being read: let that
  // propagate instead of treating it as an empty answer.
  const data = await response.json().catch((error) => {
    if (error.name === 'AbortError') throw error;
    return null;
  });

  if (!response.ok) {
    const info = data?.error;
    throw new ApiError(
      response.status,
      info?.code ?? 'error',
      info?.message ?? 'Something went wrong. Try again.',
      info?.fields,
    );
  }
  if (data === null) {
    throw new ApiError(
      response.status,
      'bad_response',
      'The server sent an unreadable answer.',
    );
  }
  return data;
}

export const apiGet = (path, signal) => request('GET', path, { signal });

// method: 'POST' | 'PATCH' | 'PUT' | 'DELETE'
export const apiSend = (method, path, body) => request(method, path, { body });
