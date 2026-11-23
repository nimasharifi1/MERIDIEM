import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';

import { openDatabase } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrate.js';
import { seedCatalog } from '../src/db/seed/seed.js';
import { createAuth } from '../src/middleware/auth.js';
import { csrfGuard } from '../src/middleware/csrf.js';
import { createAuthRouter } from '../src/routes/auth.js';
import { createAdminRouter } from '../src/routes/admin.js';
import { createPublicRouter } from '../src/routes/public.js';

process.env.SESSION_SECRET ??= 'test-secret-'.padEnd(48, 'x');
const { errorHandler } = await import('../src/middleware/errors.js');

const PASSWORD = 'correct horse battery';

async function start(t, limits) {
  const db = openDatabase(':memory:');
  runMigrations(db);
  seedCatalog(db);

  const auth = createAuth(db);
  const app = express();
  app.use(express.json());
  app.use(csrfGuard);
  app.use(auth.loadUser);
  app.use('/api/auth', createAuthRouter({ db, secureCookie: false }));
  app.use('/api/admin', auth.requireAdmin, createAdminRouter({ db }));
  app.use('/api', createPublicRouter({ db, limits }));
  app.use(errorHandler);

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const base = `http://127.0.0.1:${server.address().port}`;

  async function send(method, route, { cookie, body, header = true } = {}) {
    const response = await fetch(base + route, {
      method,
      headers: {
        ...(header ? { 'X-Requested-With': 'meridiem' } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : null };
  }

  async function signUp(email) {
    const response = await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'meridiem',
      },
      body: JSON.stringify({ name: 'Test', email, password: PASSWORD }),
    });
    return response.headers
      .getSetCookie()
      .find((c) => c.startsWith('meridiem_sid='))
      .split(';')[0];
  }

  async function admin() {
    const cookie = await signUp('admin@example.com');
    db.prepare(
      "UPDATE users SET role = 'admin' WHERE email = 'admin@example.com'",
    ).run();
    return cookie;
  }

  return { db, send, signUp, admin };
}

const emails = (db) =>
  db
    .prepare('SELECT email FROM newsletter_subscribers ORDER BY id')
    .all()
    .map((r) => r.email);
const count = (db, table) =>
  db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n;

test('newsletter: saved lowercase, repeats look the same, bad input and a missing header are refused', async (t) => {
  const { db, send } = await start(t);
  const subscribe = (body, options) =>
    send('POST', '/api/newsletter', { body, ...options });

  assert.equal((await subscribe({ email: '  Ann@Example.COM ' })).status, 204);
  assert.equal((await subscribe({ email: 'ann@example.com' })).status, 204); // a repeat gives the same answer
  assert.equal((await subscribe({ email: 'ANN@example.com' })).status, 204);
  assert.deepEqual(emails(db), ['ann@example.com']);

  for (const bad of [
    { email: 'nope' },
    { email: '' },
    {},
    { email: `${'a'.repeat(250)}@example.com` },
  ]) {
    assert.equal((await subscribe(bad)).status, 422, JSON.stringify(bad));
  }
  assert.equal(
    (await subscribe({ email: 'x@example.com' }, { header: false })).status,
    403,
  ); // CSRF guard
  assert.deepEqual(emails(db), ['ann@example.com']);
});

test('contact: stored as written, validated, and the honeypot saves nothing', async (t) => {
  const { db, send } = await start(t, { contact: 100 }); // this test sends 7 requests; the limit has its own test below
  const contact = (body) => send('POST', '/api/contact', { body });
  const valid = {
    name: ' Ann Lee ',
    email: 'Ann@Example.com',
    message: 'Does the wool coat run large? <script>alert(1)</script>',
  };

  assert.equal((await contact(valid)).status, 204);
  const stored = db
    .prepare('SELECT name, email, message FROM contact_messages')
    .get();
  assert.deepEqual(stored, {
    name: 'Ann Lee',
    email: 'ann@example.com',
    message: valid.message,
  }); // text is kept verbatim, never executed

  for (const bad of [
    { ...valid, name: '' },
    { ...valid, email: 'nope' },
    { ...valid, message: 'short' },
    { ...valid, message: 'x'.repeat(2001) },
    { name: 'A' },
  ]) {
    assert.equal(
      (await contact(bad)).status,
      422,
      JSON.stringify(bad).slice(0, 60),
    );
  }

  // A bot fills the hidden field: it is told "ok", but nothing is stored.
  assert.equal(
    (await contact({ ...valid, website: 'http://spam.example' })).status,
    204,
  );
  assert.equal(count(db, 'contact_messages'), 1);
});

test('both public forms are rate limited', async (t) => {
  const { send } = await start(t, { newsletter: 2, contact: 1 });
  const subscribe = () =>
    send('POST', '/api/newsletter', { body: { email: 'a@example.com' } });
  const contact = () =>
    send('POST', '/api/contact', {
      body: {
        name: 'A',
        email: 'a@example.com',
        message: 'Hello there, a question.',
      },
    });

  assert.deepEqual(
    [(await subscribe()).status, (await subscribe()).status],
    [204, 204],
  );
  const limited = await subscribe();
  assert.deepEqual(
    [limited.status, limited.body.error.code],
    [429, 'rate_limited'],
  );

  assert.equal((await contact()).status, 204);
  assert.equal((await contact()).status, 429);
});

test('inbox routes are admin only: signed out 401, customer 403', async (t) => {
  const { db, send, signUp } = await start(t);
  const customer = await signUp('customer@example.com');
  db.prepare(
    "INSERT INTO newsletter_subscribers (email) VALUES ('keep@example.com')",
  ).run();

  for (const [method, route] of [
    ['GET', '/api/admin/messages'],
    ['DELETE', '/api/admin/messages/1'],
    ['GET', '/api/admin/subscribers'],
    ['DELETE', '/api/admin/subscribers/1'],
  ]) {
    assert.equal(
      (await send(method, route)).status,
      401,
      `${method} ${route} signed out`,
    );
    assert.equal(
      (await send(method, route, { cookie: customer })).status,
      403,
      `${method} ${route} customer`,
    );
  }
  assert.deepEqual(emails(db), ['keep@example.com']);
});

test('admin inbox: messages newest first with pages, subscribers searchable, both deletable', async (t) => {
  const { db, send, admin } = await start(t);
  const cookie = await admin();

  const addMessage = db.prepare(
    'INSERT INTO contact_messages (name, email, message, created_at) VALUES (?, ?, ?, ?)',
  );
  addMessage.run(
    'Oldest',
    'a@example.com',
    'The first message of three.',
    '2026-01-01T00:00:00.000Z',
  );
  addMessage.run(
    'Middle',
    'b@example.com',
    'The second message of three.',
    '2026-02-01T00:00:00.000Z',
  );
  addMessage.run(
    'Newest',
    'c@example.com',
    'The third message of three.',
    '2026-03-01T00:00:00.000Z',
  );

  const list = (await send('GET', '/api/admin/messages', { cookie })).body;
  assert.deepEqual(
    list.items.map((m) => m.name),
    ['Newest', 'Middle', 'Oldest'],
  );
  assert.deepEqual(Object.keys(list.items[0]).sort(), [
    'createdAt',
    'email',
    'id',
    'message',
    'name',
  ]);

  const second = (
    await send('GET', '/api/admin/messages?pageSize=2&page=2', { cookie })
  ).body;
  assert.deepEqual(
    [
      second.items.map((m) => m.name),
      second.page,
      second.pageCount,
      second.total,
    ],
    [['Oldest'], 2, 2, 3],
  );
  assert.equal(
    (await send('GET', '/api/admin/messages?pageSize=2&page=99', { cookie }))
      .body.page,
    2,
  );

  const target = list.items[0].id;
  assert.equal(
    (await send('DELETE', `/api/admin/messages/${target}`, { cookie })).status,
    204,
  );
  assert.equal(
    (await send('DELETE', `/api/admin/messages/${target}`, { cookie })).status,
    404,
  );
  assert.equal(count(db, 'contact_messages'), 2);

  for (const e of ['ann@example.com', 'bob@example.com', 'carl@shop.test']) {
    db.prepare('INSERT INTO newsletter_subscribers (email) VALUES (?)').run(e);
  }
  const subs = (query = '') =>
    send('GET', `/api/admin/subscribers?${query}`, { cookie });
  assert.equal((await subs()).body.total, 3);
  assert.deepEqual(
    (await subs('q=shop')).body.items.map((s) => s.email),
    ['carl@shop.test'],
  );
  assert.equal((await subs('q=%25')).body.total, 0); // % is not a wildcard

  const bob = (await subs('q=bob')).body.items[0];
  assert.deepEqual(Object.keys(bob).sort(), ['createdAt', 'email', 'id']);
  assert.equal(
    (await send('DELETE', `/api/admin/subscribers/${bob.id}`, { cookie }))
      .status,
    204,
  );
  assert.equal(
    (await send('DELETE', `/api/admin/subscribers/${bob.id}`, { cookie }))
      .status,
    404,
  );
  assert.equal(count(db, 'newsletter_subscribers'), 2);
});
