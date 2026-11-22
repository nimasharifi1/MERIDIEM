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

process.env.SESSION_SECRET ??= 'test-secret-'.padEnd(48, 'x');
const { errorHandler } = await import('../src/middleware/errors.js');

const PASSWORD = 'correct horse battery';
const DAY = 86_400_000;
const ago = (ms) => new Date(Date.now() - ms).toISOString();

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

const PAYMENT_ROW = {
  paid: 'succeeded',
  unpaid: 'pending',
  failed: 'failed',
  refunded: 'refunded',
};

function addOrder(db, o) {
  const {
    number,
    status = 'paid',
    payment = 'paid',
    total = 10000,
    email = 'buyer@example.com',
    userId = null,
    code = null,
    createdAt = null,
    items = [],
  } = o;
  const id = Number(
    db
      .prepare(
        `INSERT INTO orders (order_number, user_id, email, status, payment_status, shipping_address, delivery_method_name,
                             subtotal_cents, shipping_cents, discount_cents, total_cents, discount_code, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 'Standard', ?, 0, 0, ?, ?, COALESCE(?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')))`,
      )
      .run(
        number,
        userId,
        email,
        status,
        payment,
        JSON.stringify({
          fullName: 'A Buyer',
          line1: '1 Street',
          line2: '',
          city: 'Town',
          region: '',
          postalCode: '1000',
          country: 'US',
          phone: '',
        }),
        total,
        total,
        code,
        createdAt,
      ).lastInsertRowid,
  );
  db.prepare(
    "INSERT INTO payments (order_id, provider, status, amount_cents) VALUES (?, 'simulated', ?, ?)",
  ).run(id, PAYMENT_ROW[payment], total);
  for (const item of items) {
    const variant = db
      .prepare('SELECT sku FROM product_variants WHERE id = ?')
      .get(item.variantId);
    db.prepare(
      `INSERT INTO order_items (order_id, variant_id, product_name, sku, size, color_name, unit_price_cents, quantity)
       VALUES (?, ?, 'Coat', ?, 'M', 'Ink', 5000, ?)`,
    ).run(id, item.variantId, variant.sku, item.quantity);
  }
  return id;
}

const stockOf = (db, id) =>
  db.prepare('SELECT stock FROM product_variants WHERE id = ?').get(id).stock;

test('orders and customers routes are admin only: signed out 401, customer 403', async (t) => {
  const { send, signUp } = await start(t);
  const customer = await signUp('customer@example.com');

  for (const [method, route, body] of [
    ['GET', '/api/admin/orders'],
    ['GET', '/api/admin/orders/MER-AAAAAAAA'],
    ['PATCH', '/api/admin/orders/MER-AAAAAAAA', { status: 'cancelled' }],
    ['GET', '/api/admin/customers'],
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
});

test('order list: filters, search, sort, pagination and bad queries', async (t) => {
  const { db, send, admin } = await start(t);
  const cookie = await admin();
  const get = (query = '') =>
    send('GET', `/api/admin/orders?${query}`, { cookie });

  addOrder(db, {
    number: 'MER-AAAAAAAA',
    email: 'ann@example.com',
    total: 10000,
    createdAt: ago(1 * DAY),
  });
  addOrder(db, {
    number: 'MER-BBBBBBBB',
    email: 'bob@example.com',
    status: 'shipped',
    total: 5000,
    createdAt: ago(2 * DAY),
  });
  addOrder(db, {
    number: 'MER-CCCCCCCC',
    email: 'ann@example.com',
    status: 'cancelled',
    payment: 'failed',
    total: 3000,
    createdAt: ago(3 * DAY),
  });
  addOrder(db, {
    number: 'MER-DDDDDDDD',
    email: 'dan@example.com',
    status: 'pending',
    payment: 'unpaid',
    total: 2000,
    createdAt: ago(4 * DAY),
  });

  const all = (await get()).body;
  assert.equal(all.total, 4);
  assert.deepEqual(
    all.items.map((o) => o.orderNumber),
    ['MER-AAAAAAAA', 'MER-BBBBBBBB', 'MER-CCCCCCCC', 'MER-DDDDDDDD'],
  );
  assert.deepEqual(Object.keys(all.items[0]).sort(), [
    'createdAt',
    'email',
    'itemCount',
    'orderNumber',
    'paymentStatus',
    'status',
    'totalCents',
  ]);

  assert.deepEqual(
    (await get('status=shipped')).body.items.map((o) => o.orderNumber),
    ['MER-BBBBBBBB'],
  );
  assert.deepEqual(
    (await get('payment=failed')).body.items.map((o) => o.orderNumber),
    ['MER-CCCCCCCC'],
  );
  assert.deepEqual(
    (await get('q=bbbb')).body.items.map((o) => o.orderNumber),
    ['MER-BBBBBBBB'],
  );
  assert.deepEqual(
    (await get('q=ann')).body.items.map((o) => o.orderNumber),
    ['MER-AAAAAAAA', 'MER-CCCCCCCC'],
  );
  assert.equal((await get('q=%25')).body.total, 0); // % is not a wildcard

  assert.deepEqual(
    (await get('sort=total_asc')).body.items.map((o) => o.totalCents),
    [2000, 3000, 5000, 10000],
  );
  assert.deepEqual(
    (await get('sort=oldest')).body.items[0].orderNumber,
    'MER-DDDDDDDD',
  );

  const second = (await get('pageSize=2&page=2')).body;
  assert.deepEqual(
    [second.items.length, second.page, second.pageCount],
    [2, 2, 2],
  );
  assert.equal((await get('pageSize=2&page=99')).body.page, 2);

  for (const bad of [
    'status=weird',
    'sort=password',
    'payment=maybe',
    'pageSize=500',
    'page=0',
  ]) {
    assert.equal((await get(bad)).status, 422, bad);
  }
});

test('order detail: items, address, payments, account and the allowed next steps', async (t) => {
  const { db, send, signUp, admin } = await start(t);
  const cookie = await admin();
  await signUp('shopper@example.com');
  const userId = db
    .prepare("SELECT id FROM users WHERE email = 'shopper@example.com'")
    .get().id;
  const variantId = db
    .prepare('SELECT id FROM product_variants ORDER BY id LIMIT 1')
    .get().id;

  addOrder(db, {
    number: 'MER-AAAAAAAA',
    userId,
    email: 'shopper@example.com',
    total: 10000,
    items: [{ variantId, quantity: 2 }],
  });
  addOrder(db, { number: 'MER-BBBBBBBB', total: 5000 }); // a guest

  const { status, body } = await send('GET', '/api/admin/orders/MER-AAAAAAAA', {
    cookie,
  });
  const order = body.order;
  assert.equal(status, 200);
  assert.deepEqual(
    [order.status, order.paymentStatus, order.nextStatuses],
    ['paid', 'paid', ['processing', 'shipped', 'cancelled']],
  );
  assert.equal(order.items[0].lineTotalCents, 10000);
  assert.equal(order.shippingAddress.city, 'Town');
  assert.deepEqual(
    order.payments.map((p) => [p.provider, p.status, p.amountCents]),
    [['simulated', 'succeeded', 10000]],
  );
  assert.deepEqual(
    [order.customer.id, order.customer.email],
    [userId, 'shopper@example.com'],
  );
  assert.equal(JSON.stringify(order).includes('access_token'), false);

  assert.equal(
    (await send('GET', '/api/admin/orders/MER-BBBBBBBB', { cookie })).body.order
      .customer,
    null,
  );
  assert.equal(
    (await send('GET', '/api/admin/orders/mer-aaaaaaaa', { cookie })).status,
    200,
  ); // case does not matter
  assert.equal(
    (await send('GET', '/api/admin/orders/MER-ZZZZZZZZ', { cookie })).status,
    404,
  );
  assert.equal(
    (await send('GET', '/api/admin/orders/nonsense', { cookie })).status,
    422,
  );
});

test('status changes follow the allowed moves and everything else is refused', async (t) => {
  const { db, send, admin } = await start(t);
  const cookie = await admin();
  addOrder(db, { number: 'MER-AAAAAAAA' });
  const move = (status) =>
    send('PATCH', '/api/admin/orders/MER-AAAAAAAA', {
      cookie,
      body: { status },
    });

  assert.equal((await move('processing')).body.order.status, 'processing');
  assert.equal((await move('shipped')).body.order.status, 'shipped');
  assert.equal((await move('delivered')).body.order.status, 'delivered');

  const back = await move('processing');
  assert.deepEqual(
    [back.status, back.body.error.code],
    [409, 'invalid_transition'],
  );
  assert.equal((await move('paid')).status, 409);
  assert.equal((await move('cancelled')).status, 409); // delivered orders are refunded, not cancelled
  assert.equal((await move('banana')).status, 422);

  const refunded = (await move('refunded')).body.order;
  assert.deepEqual(
    [
      refunded.status,
      refunded.paymentStatus,
      refunded.payments[0].status,
      refunded.nextStatuses,
    ],
    ['refunded', 'refunded', 'refunded', []],
  );
  assert.equal((await move('delivered')).status, 409); // a refunded order is final
  assert.equal(
    (
      await send('PATCH', '/api/admin/orders/MER-ZZZZZZZZ', {
        cookie,
        body: { status: 'shipped' },
      })
    ).status,
    404,
  );
});

test('cancelling a paid order restocks it, gives the discount back and marks the payment refunded', async (t) => {
  const { db, send, admin } = await start(t);
  const cookie = await admin();
  const [a, b] = db
    .prepare('SELECT id FROM product_variants ORDER BY id LIMIT 2')
    .all();
  db.prepare('UPDATE product_variants SET stock = 10 WHERE id IN (?, ?)').run(
    a.id,
    b.id,
  );
  db.prepare(
    "UPDATE discount_codes SET used_count = 5 WHERE code = 'WELCOME10'",
  ).run();
  addOrder(db, {
    number: 'MER-AAAAAAAA',
    code: 'WELCOME10',
    items: [
      { variantId: a.id, quantity: 3 },
      { variantId: b.id, quantity: 1 },
    ],
  });

  const cancel = () =>
    send('PATCH', '/api/admin/orders/MER-AAAAAAAA', {
      cookie,
      body: { status: 'cancelled' },
    });
  const result = await cancel();
  assert.equal(result.status, 200);
  assert.deepEqual(
    [
      result.body.order.status,
      result.body.order.paymentStatus,
      result.body.order.payments[0].status,
    ],
    ['cancelled', 'refunded', 'refunded'],
  );
  assert.deepEqual([stockOf(db, a.id), stockOf(db, b.id)], [13, 11]);
  assert.equal(
    db
      .prepare(
        "SELECT used_count AS n FROM discount_codes WHERE code = 'WELCOME10'",
      )
      .get().n,
    4,
  );

  // A second cancel is refused, so stock cannot be restored twice.
  assert.equal((await cancel()).status, 409);
  assert.deepEqual([stockOf(db, a.id), stockOf(db, b.id)], [13, 11]);
});

test('cancelling a stuck pending order marks its payment failed; deleted variants are skipped', async (t) => {
  const { db, send, admin } = await start(t);
  const cookie = await admin();
  const [kept, gone] = db
    .prepare('SELECT id FROM product_variants ORDER BY id LIMIT 2')
    .all();
  db.prepare('UPDATE product_variants SET stock = 4 WHERE id = ?').run(kept.id);
  addOrder(db, {
    number: 'MER-AAAAAAAA',
    status: 'pending',
    payment: 'unpaid',
    items: [
      { variantId: kept.id, quantity: 2 },
      { variantId: gone.id, quantity: 1 },
    ],
  });
  db.prepare('DELETE FROM product_variants WHERE id = ?').run(gone.id);

  const { status, body } = await send(
    'PATCH',
    '/api/admin/orders/MER-AAAAAAAA',
    { cookie, body: { status: 'cancelled' } },
  );
  assert.equal(status, 200);
  assert.deepEqual(
    [body.order.paymentStatus, body.order.payments[0].status],
    ['failed', 'failed'],
  );
  assert.equal(stockOf(db, kept.id), 6);

  // A pending order can only be cancelled, nothing else.
  addOrder(db, {
    number: 'MER-BBBBBBBB',
    status: 'pending',
    payment: 'unpaid',
  });
  assert.equal(
    (
      await send('PATCH', '/api/admin/orders/MER-BBBBBBBB', {
        cookie,
        body: { status: 'shipped' },
      })
    ).status,
    409,
  );
});

test('customers: only customers, paid orders and spending, search and sort', async (t) => {
  const { db, send, signUp, admin } = await start(t);
  const cookie = await admin();
  await signUp('cat@example.com');
  await signUp('dan@example.com');
  const cat = db
    .prepare("SELECT id FROM users WHERE email = 'cat@example.com'")
    .get().id;

  addOrder(db, { number: 'MER-AAAAAAAA', userId: cat, total: 3000 });
  addOrder(db, {
    number: 'MER-BBBBBBBB',
    userId: cat,
    total: 2000,
    status: 'shipped',
  });
  addOrder(db, {
    number: 'MER-CCCCCCCC',
    userId: cat,
    total: 9999,
    status: 'refunded',
    payment: 'refunded',
  });
  addOrder(db, {
    number: 'MER-DDDDDDDD',
    userId: cat,
    total: 7777,
    status: 'cancelled',
    payment: 'failed',
  });

  const get = (query = '') =>
    send('GET', `/api/admin/customers?${query}`, { cookie });
  const all = (await get()).body;
  assert.equal(all.total, 2); // the admin is not listed
  assert.deepEqual(Object.keys(all.items[0]).sort(), [
    'createdAt',
    'email',
    'id',
    'name',
    'paidOrders',
    'spentCents',
  ]);

  const row = all.items.find((c) => c.email === 'cat@example.com');
  assert.deepEqual([row.paidOrders, row.spentCents], [2, 5000]); // refunded and failed orders do not count
  assert.deepEqual(
    all.items.find((c) => c.email === 'dan@example.com').spentCents,
    0,
  );

  assert.equal(
    (await get('sort=spent')).body.items[0].email,
    'cat@example.com',
  );
  assert.deepEqual(
    (await get('q=dan')).body.items.map((c) => c.email),
    ['dan@example.com'],
  );
  assert.equal((await get('q=%25')).body.total, 0);
  assert.equal((await get('sort=password')).status, 422);
});
