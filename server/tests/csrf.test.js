import { test } from 'node:test';
import assert from 'node:assert/strict';

import { csrfGuardFor } from '../src/middleware/csrf.js';

// Runs the guard on a fake request and reports "ok" or the error's status.
function call(guard, headers, method = 'POST') {
  let result = 'unset';
  guard({ method, headers }, {}, (error) => {
    result = error ? error.status : 'ok';
  });
  return result;
}

test('csrf guard: needs the header, and an Origin that is ours or on the allowed list', () => {
  const guard = csrfGuardFor(['https://shop.vercel.app']);
  const base = { 'x-requested-with': 'meridiem', host: 'api.example.com' };

  assert.equal(
    call(guard, { ...base, origin: 'https://api.example.com' }),
    'ok',
  );
  assert.equal(
    call(guard, { ...base, origin: 'https://shop.vercel.app' }),
    'ok',
  );
  assert.equal(call(guard, base), 'ok'); // no Origin (curl): the header is enough
  assert.equal(call(guard, { ...base, origin: 'https://evil.example' }), 403);
  assert.equal(call(guard, { ...base, origin: 'null' }), 403);
  assert.equal(
    call(guard, {
      ...base,
      'x-requested-with': undefined,
      origin: 'https://shop.vercel.app',
    }),
    403,
  );
  assert.equal(
    call(csrfGuardFor(), { ...base, origin: 'https://shop.vercel.app' }),
    403,
  ); // not listed
  assert.equal(
    call(
      guard,
      { host: 'api.example.com', origin: 'https://evil.example' },
      'GET',
    ),
    'ok',
  ); // reads are safe
});
