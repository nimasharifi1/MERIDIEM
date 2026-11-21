import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';

import { openDatabase } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrate.js';
import { createAuth } from '../src/middleware/auth.js';
import { csrfGuard } from '../src/middleware/csrf.js';
import { createAuthRouter } from '../src/routes/auth.js';
import { createAccountRouter } from '../src/routes/account.js';

// errors.js reads config.js, which insists on a SESSION_SECRET, and `node --test`
// does not load .env. So set one before importing it.
process.env.SESSION_SECRET ??= 'test-secret-'.padEnd(48, 'x');
const { errorHandler } = await import('../src/middleware/errors.js');

const PASSWORD = 'correct horse battery';
const ADDRESS = {
  fullName: 'Amelie Laurent',
  line1: '12 Rue Cler',
  city: 'Paris',
  postalCode: '75007',
  country: 'France',
};

// The real auth and account routers on a real port, with a throwaway database.
async function start(t) {
  const db = openDatabase(':memory:');
  runMigrations(db);
  const auth = createAuth(db);

  const app = express();
  app.use(express.json());
  app.use(csrfGuard);
  app.use(auth.loadUser);
  app.use('/api/auth', createAuthRouter({ db, secureCookie: false }));
  app.use('/api/account', auth.requireAuth, createAccountRouter({ db }));
  app.use(errorHandler);

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const base = `http://127.0.0.1:${server.address().port}`;

  async function call(path, { method = 'GET', body, cookie } = {}) {
    const response = await fetch(base + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'meridiem',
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

  // Registers a user and returns their session cookie.
  async function signUp(email) {
    const response = await call('/api/auth/register', {
      method: 'POST',
      body: { name: 'Test', email, password: PASSWORD },
    });
    return response.setCookie.split(';')[0];
  }

  return { call, signUp };
}

const post = (call, cookie, body = ADDRESS) =>
  call('/api/account/addresses', { method: 'POST', cookie, body });
const list = async (call, cookie) =>
  (await call('/api/account/addresses', { cookie })).body.items;

test('account routes need a signed-in user', async (t) => {
  const { call } = await start(t);
  assert.equal((await call('/api/account/addresses')).status, 401);
  assert.equal(
    (await call('/api/account', { method: 'PATCH', body: { name: 'X' } }))
      .status,
    401,
  );
  assert.equal(
    (await call('/api/account/password', { method: 'PATCH', body: {} })).status,
    401,
  );
});

test('the profile changes the name only; email and role in the body are ignored', async (t) => {
  const { call, signUp } = await start(t);
  const cookie = await signUp('a@example.com');

  const ok = await call('/api/account', {
    method: 'PATCH',
    cookie,
    body: { name: '  Amelie Laurent  ' },
  });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.user.name, 'Amelie Laurent');

  assert.equal(
    (
      await call('/api/account', {
        method: 'PATCH',
        cookie,
        body: { name: '   ' },
      })
    ).body.error.fields.name !== undefined,
    true,
  );

  await call('/api/account', {
    method: 'PATCH',
    cookie,
    body: { name: 'Amelie', role: 'admin', email: 'evil@example.com' },
  });
  const me = (await call('/api/auth/me', { cookie })).body.user;
  assert.deepEqual(
    [me.name, me.role, me.email],
    ['Amelie', 'customer', 'a@example.com'],
  );
});

test('changing the password checks the old one and signs out other devices only', async (t) => {
  const { call, signUp } = await start(t);
  const here = await signUp('a@example.com');
  const other = (
    await call('/api/auth/login', {
      method: 'POST',
      body: { email: 'a@example.com', password: PASSWORD },
    })
  ).setCookie.split(';')[0];

  const change = (body) =>
    call('/api/account/password', { method: 'PATCH', cookie: here, body });

  const wrong = await change({
    currentPassword: 'not the password',
    newPassword: 'a brand new password',
  });
  assert.equal(wrong.status, 422);
  assert.ok(wrong.body.error.fields.currentPassword);
  assert.ok(
    (await change({ currentPassword: PASSWORD, newPassword: 'short' })).body
      .error.fields.newPassword,
  );

  assert.equal(
    (
      await change({
        currentPassword: PASSWORD,
        newPassword: 'a brand new password',
      })
    ).status,
    204,
  );

  assert.ok((await call('/api/auth/me', { cookie: here })).body.user); // this device stays signed in
  assert.equal((await call('/api/auth/me', { cookie: other })).body.user, null); // the other one is out

  const login = (password) =>
    call('/api/auth/login', {
      method: 'POST',
      body: { email: 'a@example.com', password },
    });
  assert.equal((await login(PASSWORD)).status, 401);
  assert.equal((await login('a brand new password')).status, 200);
});

test('addresses: first is the default, one default at a time, the default is promoted on delete, and there is a limit', async (t) => {
  const { call, signUp } = await start(t);
  const cookie = await signUp('a@example.com');
  const put = (id, body) =>
    call(`/api/account/addresses/${id}`, { method: 'PUT', cookie, body });

  assert.equal((await post(call, cookie)).status, 204);
  assert.equal(
    (await post(call, cookie, { ...ADDRESS, label: 'Work' })).status,
    204,
  );
  let items = await list(call, cookie);
  assert.deepEqual(
    items.map((a) => a.isDefault),
    [true, false],
  );
  assert.equal(items[0].line2, ''); // optional fields default to empty text

  const [first, second] = items;
  assert.equal(
    (await put(second.id, { ...ADDRESS, label: 'Work', isDefault: true }))
      .status,
    204,
  );
  items = await list(call, cookie);
  assert.deepEqual(
    items.map((a) => [a.id, a.isDefault]),
    [
      [second.id, true],
      [first.id, false],
    ],
  );

  await put(second.id, { ...ADDRESS, isDefault: false }); // the default cannot be unticked
  assert.equal((await list(call, cookie))[0].isDefault, true);

  assert.equal(
    (
      await call(`/api/account/addresses/${second.id}`, {
        method: 'DELETE',
        cookie,
      })
    ).status,
    204,
  );
  items = await list(call, cookie);
  assert.deepEqual(
    items.map((a) => [a.id, a.isDefault]),
    [[first.id, true]],
  ); // promoted

  const bad = await post(call, cookie, {});
  assert.equal(bad.status, 422);
  assert.deepEqual(Object.keys(bad.body.error.fields).sort(), [
    'city',
    'country',
    'fullName',
    'line1',
    'postalCode',
  ]);

  for (let i = 0; i < 9; i++)
    assert.equal((await post(call, cookie)).status, 204);
  const over = await post(call, cookie);
  assert.equal(over.status, 422);
  assert.equal(over.body.error.code, 'address_limit');
});

test("one user cannot read, change or delete another user's address", async (t) => {
  const { call, signUp } = await start(t);
  const alice = await signUp('alice@example.com');
  const bob = await signUp('bob@example.com');

  await post(call, alice);
  const [address] = await list(call, alice);

  const url = `/api/account/addresses/${address.id}`;
  assert.equal(
    (
      await call(url, {
        method: 'PUT',
        cookie: bob,
        body: { ...ADDRESS, city: 'Hacked' },
      })
    ).status,
    404,
  );
  assert.equal(
    (await call(url, { method: 'DELETE', cookie: bob })).status,
    404,
  );
  assert.deepEqual(await list(call, bob), []);
  assert.equal((await list(call, alice))[0].city, 'Paris'); // untouched
});
