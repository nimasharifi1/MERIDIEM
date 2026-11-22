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
import { validateDiscount } from '../src/services/discounts.js';

process.env.SESSION_SECRET ??= 'test-secret-'.padEnd(48, 'x');
const { errorHandler } = await import('../src/middleware/errors.js');

const PASSWORD = 'correct horse battery';

async function start(t) {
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
  app.use(errorHandler);

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const base = `http://127.0.0.1:${server.address().port}`;

  async function send(method, route, { cookie, body } = {}) {
    const response = await fetch(base + route, {
      method,
      headers: {
        'X-Requested-With': 'meridiem',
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

const row = (db, code) =>
  db.prepare('SELECT * FROM discount_codes WHERE code = ?').get(code);
const failsWith = (pattern) => (error) =>
  error.code === 'invalid_discount' && pattern.test(error.message);

test('discount routes are admin only and change nothing without a session', async (t) => {
  const { db, send, signUp } = await start(t);
  const customer = await signUp('customer@example.com');

  for (const [method, route, body] of [
    ['GET', '/api/admin/discounts'],
    [
      'POST',
      '/api/admin/discounts',
      { code: 'HACK', type: 'fixed', value: 999 },
    ],
    ['PATCH', '/api/admin/discounts/1', { isActive: false }],
    ['DELETE', '/api/admin/discounts/1'],
  ]) {
    assert.equal(
      (await send(method, route, { body })).status,
      401,
      `${method} ${route} signed out`,
    );
    assert.equal(
      (await send(method, route, { body, cookie: customer })).status,
      403,
      `${method} ${route} customer`,
    );
  }
  assert.equal(
    db.prepare('SELECT COUNT(*) AS n FROM discount_codes').get().n,
    2,
  );
  assert.equal(row(db, 'WELCOME10').is_active, 1);
});

test('list: the seeded codes with their status', async (t) => {
  const { send, admin } = await start(t);
  const cookie = await admin();

  const { status, body } = await send('GET', '/api/admin/discounts', {
    cookie,
  });
  assert.equal(status, 200);
  assert.deepEqual(body.items.map((d) => d.code).sort(), [
    'SAVE20',
    'WELCOME10',
  ]);
  assert.deepEqual(Object.keys(body.items[0]).sort(), [
    'code',
    'expiresAt',
    'id',
    'isActive',
    'maxUses',
    'minSubtotalCents',
    'startsAt',
    'status',
    'type',
    'usedCount',
    'value',
  ]);
  assert.deepEqual(
    body.items.map((d) => d.status),
    ['active', 'active'],
  );
});

test('create: uppercase, defaults, normalized dates, duplicates and bad input', async (t) => {
  const { db, send, admin } = await start(t);
  const cookie = await admin();
  const create = (body) =>
    send('POST', '/api/admin/discounts', { cookie, body });

  const made = await create({ code: ' spring15 ', type: 'percent', value: 15 });
  assert.equal(made.status, 201);
  const stored = row(db, 'SPRING15');
  assert.deepEqual(
    [
      stored.type,
      stored.value,
      stored.min_subtotal_cents,
      stored.max_uses,
      stored.is_active,
      stored.used_count,
    ],
    ['percent', 15, 0, null, 1, 0],
  );

  const dated = await create({
    code: 'DATES',
    type: 'fixed',
    value: 500,
    startsAt: '2030-01-01T00:00:00Z',
    expiresAt: '2030-02-01T00:00:00Z',
  });
  assert.equal(dated.status, 201);
  assert.deepEqual(
    [row(db, 'DATES').starts_at, row(db, 'DATES').expires_at],
    ['2030-01-01T00:00:00.000Z', '2030-02-01T00:00:00.000Z'],
  );

  assert.equal(
    (await create({ code: 'spring15', type: 'fixed', value: 100 })).status,
    409,
  ); // same code, any case
  assert.equal(
    (await create({ code: 'welcome10', type: 'fixed', value: 100 })).status,
    409,
  );

  const tooMuch = await create({ code: 'BIG', type: 'percent', value: 150 });
  assert.deepEqual(
    [tooMuch.status, Boolean(tooMuch.body.error.fields.value)],
    [422, true],
  );
  const backwards = await create({
    code: 'BACK',
    type: 'fixed',
    value: 100,
    startsAt: '2030-02-01T00:00:00Z',
    expiresAt: '2030-01-01T00:00:00Z',
  });
  assert.deepEqual(
    [backwards.status, Boolean(backwards.body.error.fields.expiresAt)],
    [422, true],
  );

  for (const bad of [
    { code: 'a b', type: 'fixed', value: 100 },
    { code: 'ab', type: 'fixed', value: 100 },
    { code: 'FREE', type: 'free', value: 100 },
    { code: 'ZERO', type: 'fixed', value: 0 },
    { code: 'HALF', type: 'percent', value: 1.5 },
    { code: 'DATE', type: 'fixed', value: 100, startsAt: 'tomorrow' },
    { code: 'USES', type: 'fixed', value: 100, maxUses: 0 },
    { code: 'MIN', type: 'fixed', value: 100, minSubtotalCents: -1 },
  ]) {
    assert.equal((await create(bad)).status, 422, JSON.stringify(bad));
  }
});

test('a code made in the admin follows the checkout rules', async (t) => {
  const { db, send, admin } = await start(t);
  const cookie = await admin();
  const made = await send('POST', '/api/admin/discounts', {
    cookie,
    body: {
      code: 'test15',
      type: 'percent',
      value: 15,
      minSubtotalCents: 5000,
    },
  });
  const patch = (body) =>
    send('PATCH', `/api/admin/discounts/${made.body.id}`, { cookie, body });

  assert.deepEqual(validateDiscount(db, 'test15', 10000), {
    code: 'TEST15',
    amountCents: 1500,
  });
  assert.throws(() => validateDiscount(db, 'TEST15', 4000), failsWith(/Spend/));

  await patch({ isActive: false });
  assert.throws(
    () => validateDiscount(db, 'TEST15', 10000),
    failsWith(/not valid/),
  );
  await patch({ isActive: true });

  await patch({ expiresAt: '2020-01-01T00:00:00Z' });
  assert.throws(
    () => validateDiscount(db, 'TEST15', 10000),
    failsWith(/expired/),
  );
  await patch({ expiresAt: null });
  assert.equal(validateDiscount(db, 'TEST15', 10000).amountCents, 1500);

  await patch({ startsAt: '2099-01-01T00:00:00Z' });
  assert.throws(
    () => validateDiscount(db, 'TEST15', 10000),
    failsWith(/not valid yet/),
  );
  await patch({ startsAt: null });

  await patch({ maxUses: 1 });
  db.prepare(
    "UPDATE discount_codes SET used_count = 1 WHERE code = 'TEST15'",
  ).run();
  assert.throws(
    () => validateDiscount(db, 'TEST15', 10000),
    failsWith(/fully redeemed/),
  );
});

test('update: merged rules, protected rename once used, and the status word', async (t) => {
  const { db, send, admin } = await start(t);
  const cookie = await admin();
  const create = async (body) =>
    (await send('POST', '/api/admin/discounts', { cookie, body })).body.id;
  const patch = (id, body) =>
    send('PATCH', `/api/admin/discounts/${id}`, { cookie, body });

  // SAVE20 is a fixed 2000: turning it into a percentage keeps value 2000, which is not allowed.
  const save20 = db
    .prepare("SELECT id FROM discount_codes WHERE code = 'SAVE20'")
    .get().id;
  const blocked = await patch(save20, { type: 'percent' });
  assert.deepEqual(
    [blocked.status, Boolean(blocked.body.error.fields.value)],
    [422, true],
  );
  assert.equal(
    (await patch(save20, { type: 'percent', value: 20 })).status,
    204,
  );
  assert.equal((await patch(99999, { isActive: false })).status, 404);
  assert.equal((await patch(save20, {})).status, 204); // nothing to change is fine

  // Renaming: free while unused, refused once used.
  const free = await create({ code: 'RENAMEME', type: 'fixed', value: 100 });
  assert.equal((await patch(free, { code: 'renamed' })).status, 204);
  assert.ok(row(db, 'RENAMED'));
  db.prepare(
    "UPDATE discount_codes SET used_count = 3 WHERE code = 'RENAMED'",
  ).run();
  const renamed = await patch(free, { code: 'AGAIN' });
  assert.deepEqual([renamed.status, renamed.body.error.code], [409, 'in_use']);
  assert.equal(
    (await patch(free, { code: 'renamed', value: 250 })).status,
    204,
  ); // same name in another case is not a rename

  // The status word.
  const disabled = await create({
    code: 'OFF',
    type: 'fixed',
    value: 100,
    isActive: false,
  });
  const scheduled = await create({
    code: 'LATER',
    type: 'fixed',
    value: 100,
    startsAt: '2099-01-01T00:00:00Z',
  });
  const expired = await create({
    code: 'GONE',
    type: 'fixed',
    value: 100,
    expiresAt: '2020-01-01T00:00:00Z',
  });
  const usedUp = await create({
    code: 'LASTONE',
    type: 'fixed',
    value: 100,
    maxUses: 2,
  });
  db.prepare(
    "UPDATE discount_codes SET used_count = 2 WHERE code = 'LASTONE'",
  ).run();

  const list = (await send('GET', '/api/admin/discounts', { cookie })).body
    .items;
  const statusOf = (id) => list.find((d) => d.id === id).status;
  assert.deepEqual([disabled, scheduled, expired, usedUp].map(statusOf), [
    'disabled',
    'scheduled',
    'expired',
    'used_up',
  ]);
});

test('delete: an unused code goes, a used one must be disabled instead', async (t) => {
  const { db, send, admin } = await start(t);
  const cookie = await admin();
  const made = await send('POST', '/api/admin/discounts', {
    cookie,
    body: { code: 'TEMP', type: 'fixed', value: 100 },
  });

  assert.equal(
    (await send('DELETE', `/api/admin/discounts/${made.body.id}`, { cookie }))
      .status,
    204,
  );
  assert.equal(
    (await send('DELETE', `/api/admin/discounts/${made.body.id}`, { cookie }))
      .status,
    404,
  );

  db.prepare(
    "UPDATE discount_codes SET used_count = 1 WHERE code = 'WELCOME10'",
  ).run();
  const used = db
    .prepare("SELECT id FROM discount_codes WHERE code = 'WELCOME10'")
    .get().id;
  const refused = await send('DELETE', `/api/admin/discounts/${used}`, {
    cookie,
  });
  assert.deepEqual([refused.status, refused.body.error.code], [409, 'in_use']);
  assert.ok(row(db, 'WELCOME10'));
});
