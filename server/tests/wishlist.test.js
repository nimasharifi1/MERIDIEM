import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';

import { openDatabase } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrate.js';
import { seedCatalog } from '../src/db/seed/seed.js';
import { createAuth } from '../src/middleware/auth.js';
import { csrfGuard } from '../src/middleware/csrf.js';
import { createAuthRouter } from '../src/routes/auth.js';
import { createWishlistRouter } from '../src/routes/wishlist.js';

// errors.js reads config.js, which insists on a SESSION_SECRET, and `node --test`
// does not load .env. So set one before importing it.
process.env.SESSION_SECRET ??= 'test-secret-'.padEnd(48, 'x');
const { errorHandler } = await import('../src/middleware/errors.js');

const PASSWORD = 'correct horse battery';

async function start(t) {
  const db = openDatabase(':memory:');
  runMigrations(db);
  seedCatalog(db);
  const [p1, p2] = db
    .prepare('SELECT id FROM products ORDER BY id LIMIT 2')
    .all()
    .map((row) => row.id);

  const auth = createAuth(db);
  const app = express();
  app.use(express.json());
  app.use(csrfGuard);
  app.use(auth.loadUser);
  app.use('/api/auth', createAuthRouter({ db, secureCookie: false }));
  app.use('/api/wishlist', auth.requireAuth, createWishlistRouter({ db }));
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
      cookies: response.headers.getSetCookie(),
    };
  }

  async function signUp(email) {
    const response = await call('/api/auth/register', {
      method: 'POST',
      body: { name: 'Test', email, password: PASSWORD },
    });
    return response.cookies
      .find((c) => c.startsWith('meridiem_sid='))
      .split(';')[0];
  }

  const put = (cookie, id) =>
    call(`/api/wishlist/${id}`, { method: 'PUT', cookie });
  const del = (cookie, id) =>
    call(`/api/wishlist/${id}`, { method: 'DELETE', cookie });
  const ids = async (cookie) =>
    (await call('/api/wishlist', { cookie })).body.ids;

  return { db, call, signUp, put, del, ids, p1, p2 };
}

test('the wishlist needs a signed-in user', async (t) => {
  const { call, p1 } = await start(t);
  assert.equal((await call('/api/wishlist')).status, 401);
  assert.equal((await call('/api/wishlist/products')).status, 401);
  assert.equal(
    (await call(`/api/wishlist/${p1}`, { method: 'PUT' })).status,
    401,
  );
  assert.equal(
    (await call(`/api/wishlist/${p1}`, { method: 'DELETE' })).status,
    401,
  );
});

test('save, list newest first, and remove; doing either twice is harmless', async (t) => {
  const { db, call, signUp, put, del, ids, p1, p2 } = await start(t);
  const cookie = await signUp('a@example.com');

  assert.equal((await put(cookie, p1)).status, 204);
  assert.equal((await put(cookie, p1)).status, 204); // saving twice
  assert.equal((await put(cookie, p2)).status, 204);
  db.prepare(
    "UPDATE wishlist_items SET created_at = '2000-01-01T00:00:00.000Z' WHERE product_id = ?",
  ).run(p1);

  assert.deepEqual(await ids(cookie), [p2, p1]);

  const { items } = (await call('/api/wishlist/products', { cookie })).body;
  assert.deepEqual(
    items.map((p) => p.id),
    [p2, p1],
  );
  assert.ok(items[0].name && items[0].variants.length > 0); // full product, variants included for quick view

  assert.equal((await del(cookie, p1)).status, 204);
  assert.equal((await del(cookie, p1)).status, 204); // removing twice
  assert.deepEqual(await ids(cookie), [p2]);
});

test('unknown, inactive and malformed product ids are refused', async (t) => {
  const { db, signUp, put, p2 } = await start(t);
  const cookie = await signUp('a@example.com');

  assert.equal((await put(cookie, 999999)).status, 404);
  assert.equal((await put(cookie, 'abc')).status, 422);

  db.prepare('UPDATE products SET is_active = 0 WHERE id = ?').run(p2);
  assert.equal((await put(cookie, p2)).status, 404);
});

test('wishlists are private, and inactive products drop out of the list', async (t) => {
  const { db, call, signUp, put, del, ids, p1, p2 } = await start(t);
  const alice = await signUp('alice@example.com');
  const bob = await signUp('bob@example.com');

  await put(alice, p1);
  await put(alice, p2);
  assert.deepEqual(await ids(bob), []); // Bob sees nothing of Alice's
  await del(bob, p1); // and cannot remove it
  assert.equal((await ids(alice)).length, 2);

  db.prepare('UPDATE products SET is_active = 0 WHERE id = ?').run(p2);
  assert.deepEqual(await ids(alice), [p1]);
  const { items } = (await call('/api/wishlist/products', { cookie: alice }))
    .body;
  assert.deepEqual(
    items.map((p) => p.id),
    [p1],
  );
});
