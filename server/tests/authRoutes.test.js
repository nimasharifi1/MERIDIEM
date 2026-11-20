import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';

import { openDatabase } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrate.js';
import { createAuth } from '../src/middleware/auth.js';
import { csrfGuard } from '../src/middleware/csrf.js';
import { createAuthRouter } from '../src/routes/auth.js';

// errors.js reads config.js, which insists on a SESSION_SECRET, and `node --test`
// does not load .env. So set one before importing it.
process.env.SESSION_SECRET ??= 'test-secret-'.padEnd(48, 'x');
const { errorHandler } = await import('../src/middleware/errors.js');

const NEW_USER = {
  name: 'Amelie',
  email: 'Amelie@Example.com',
  password: 'correct horse battery',
};

// Runs the real router on a real port with a throwaway database.
async function start(t, limits) {
  const db = openDatabase(':memory:');
  runMigrations(db);

  const app = express();
  app.use(express.json());
  app.use(csrfGuard);
  app.use(createAuth(db).loadUser);
  app.use('/api/auth', createAuthRouter({ db, secureCookie: false, limits }));
  app.use(errorHandler);

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const base = `http://127.0.0.1:${server.address().port}`;

  async function call(
    path,
    { method = 'GET', body, cookie, csrf = true } = {},
  ) {
    const response = await fetch(base + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(csrf ? { 'X-Requested-With': 'meridiem' } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await response.text();
    return {
      status: response.status,
      body: text ? JSON.parse(text) : null,
      setCookie: response.headers.get('set-cookie'),
    };
  }

  return { call };
}

const cookieOf = (response) => response.setCookie.split(';')[0];
const register = (call, user = NEW_USER) =>
  call('/api/auth/register', { method: 'POST', body: user });
const login = (call, body, cookie) =>
  call('/api/auth/login', { method: 'POST', body, cookie });

test('register signs the user in with a locked-down cookie', async (t) => {
  const { call } = await start(t);
  assert.deepEqual((await call('/api/auth/me')).body, { user: null });

  const response = await register(call);
  assert.equal(response.status, 201);
  assert.deepEqual(response.body.user, {
    id: response.body.user.id,
    email: 'amelie@example.com', // lowercased
    name: 'Amelie',
    role: 'customer',
  });
  assert.equal(JSON.stringify(response.body).includes('scrypt'), false); // no hash in the response

  assert.match(response.setCookie, /HttpOnly/i);
  assert.match(response.setCookie, /SameSite=Lax/i);
  assert.match(response.setCookie, /Path=\//i);
  assert.doesNotMatch(response.setCookie, /Secure/i); // only in production

  const me = await call('/api/auth/me', { cookie: cookieOf(response) });
  assert.equal(me.body.user.email, 'amelie@example.com');
});

test('registering validates input and refuses a duplicate email in any letter case', async (t) => {
  const { call } = await start(t);
  assert.equal((await register(call)).status, 201);

  const duplicate = await register(call, {
    ...NEW_USER,
    email: 'AMELIE@example.com',
  });
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.body.error.code, 'email_taken');

  const bad = await register(call, {
    name: '',
    email: 'nope',
    password: 'short',
  });
  assert.equal(bad.status, 422);
  assert.deepEqual(Object.keys(bad.body.error.fields).sort(), [
    'email',
    'name',
    'password',
  ]);
});

test('login gives one identical failure for a wrong password and an unknown email, and replaces the old session', async (t) => {
  const { call } = await start(t);
  const registered = await register(call);
  const oldCookie = cookieOf(registered);

  const wrongPassword = await login(call, {
    email: 'amelie@example.com',
    password: 'wrong password!!',
  });
  const unknownEmail = await login(call, {
    email: 'nobody@example.com',
    password: 'whatever123',
  });
  assert.equal(wrongPassword.status, 401);
  assert.deepEqual(wrongPassword.body, unknownEmail.body);

  const ok = await login(
    call,
    { email: 'AMELIE@example.com', password: NEW_USER.password },
    oldCookie,
  );
  assert.equal(ok.status, 200);
  const newCookie = cookieOf(ok);
  assert.notEqual(newCookie, oldCookie);

  assert.equal(
    (await call('/api/auth/me', { cookie: oldCookie })).body.user,
    null,
  ); // replaced
  assert.equal(
    (await call('/api/auth/me', { cookie: newCookie })).body.user.name,
    'Amelie',
  );
});

test('logout ends the session and clears the cookie', async (t) => {
  const { call } = await start(t);
  const cookie = cookieOf(await register(call));

  const out = await call('/api/auth/logout', { method: 'POST', cookie });
  assert.equal(out.status, 204);
  assert.match(out.setCookie, /^meridiem_sid=;/);
  assert.equal((await call('/api/auth/me', { cookie })).body.user, null);
});

test('requests that change data need the custom header and a matching Origin', async (t) => {
  const { call } = await start(t);
  assert.equal(
    (await call('/api/auth/logout', { method: 'POST', csrf: false })).status,
    403,
  );

  // The guard itself, with fake requests (a real fetch cannot set Origin freely).
  const run = (req) => {
    let passed;
    csrfGuard(req, {}, (error) => {
      passed = error;
    });
    return passed;
  };
  const header = { 'x-requested-with': 'meridiem' };

  assert.equal(run({ method: 'GET', headers: {} }), undefined);
  assert.equal(run({ method: 'POST', headers: {} }).status, 403);
  assert.equal(run({ method: 'POST', headers: header }), undefined); // curl: no Origin
  assert.equal(
    run({
      method: 'POST',
      headers: {
        ...header,
        origin: 'http://localhost:5173',
        host: 'localhost:5173',
      },
    }),
    undefined,
  );
  assert.equal(
    run({
      method: 'POST',
      headers: {
        ...header,
        origin: 'https://evil.example',
        host: 'localhost:5173',
      },
    }).status,
    403,
  );
  assert.equal(
    run({
      method: 'POST',
      headers: { ...header, origin: 'null', host: 'localhost:5173' },
    }).status,
    403,
  );
});

test('too many login attempts are rate limited', async (t) => {
  const { call } = await start(t, { login: 3 });
  const attempt = () =>
    login(call, { email: 'amelie@example.com', password: 'wrong password!!' });

  for (let i = 0; i < 3; i++) assert.equal((await attempt()).status, 401);
  const blocked = await attempt();
  assert.equal(blocked.status, 429);
  assert.equal(blocked.body.error.code, 'rate_limited');
});
