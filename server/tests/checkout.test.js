import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';

import { openDatabase } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrate.js';
import { seedCatalog } from '../src/db/seed/seed.js';
import { createAuth } from '../src/middleware/auth.js';
import { csrfGuard } from '../src/middleware/csrf.js';
import { createAuthRouter } from '../src/routes/auth.js';
import { createCartRouter } from '../src/routes/cart.js';
import { createCheckoutRouter } from '../src/routes/checkout.js';
import { createOrdersRouter } from '../src/routes/orders.js';
import { simulatedPayments } from '../src/services/payments/simulated.js';

// errors.js reads config.js, which insists on a SESSION_SECRET, and `node --test`
// does not load .env. So set one before importing it.
process.env.SESSION_SECRET ??= 'test-secret-'.padEnd(48, 'x');
const { errorHandler } = await import('../src/middleware/errors.js');

const PASSWORD = 'correct horse battery';
const ADDRESS = {
  email: 'amelie@example.com',
  fullName: 'Amelie Laurent',
  line1: '12 Rue Cler',
  line2: '',
  city: 'Paris',
  region: '',
  postalCode: '75007',
  country: 'France',
  phone: '',
};

const cookieOf = (response, name) =>
  response.cookies.find((c) => c.startsWith(`${name}=`))?.split(';')[0];

async function start(t, { provider = simulatedPayments } = {}) {
  const db = openDatabase(':memory:');
  runMigrations(db);
  seedCatalog(db);

  const variant = db
    .prepare(
      'SELECT MIN(id) AS id, product_id AS productId FROM product_variants GROUP BY product_id ORDER BY product_id LIMIT 1',
    )
    .get();
  db.prepare('UPDATE product_variants SET stock = 3 WHERE id = ?').run(
    variant.id,
  );
  db.prepare('UPDATE products SET price_cents = 5000 WHERE id = ?').run(
    variant.productId,
  );
  const [standard, express_] = db
    .prepare('SELECT id FROM delivery_methods ORDER BY price_cents, id')
    .all()
    .map((m) => m.id);

  const auth = createAuth(db);
  const app = express();
  app.use(express.json());
  app.use(csrfGuard);
  app.use(auth.loadUser);
  app.use('/api/auth', createAuthRouter({ db, secureCookie: false }));
  app.use('/api/cart', createCartRouter({ db, secureCookie: false }));
  app.use('/api/checkout', createCheckoutRouter({ db, provider }));
  app.use(
    '/api/orders',
    createOrdersRouter({ db, requireAuth: auth.requireAuth }),
  );
  app.use(errorHandler);

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const base = `http://127.0.0.1:${server.address().port}`;

  async function call(path, { method = 'GET', body, cookies = [] } = {}) {
    const response = await fetch(base + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'meridiem',
        ...(cookies.length ? { Cookie: cookies.join('; ') } : {}),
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
    return cookieOf(response, 'meridiem_sid');
  }

  // Puts `quantity` of the controlled variant in a bag; returns the cookie that identifies it.
  async function fillBag(quantity, cookies = []) {
    const response = await call('/api/cart/items', {
      method: 'POST',
      cookies,
      body: { variantId: variant.id, quantity },
    });
    return cookies.length ? cookies[0] : cookieOf(response, 'meridiem_cart');
  }

  const order = (cookies, extra = {}) =>
    call('/api/checkout/orders', {
      method: 'POST',
      cookies,
      body: { ...ADDRESS, deliveryMethodId: standard, ...extra },
    });

  const stock = () =>
    db
      .prepare('SELECT stock FROM product_variants WHERE id = ?')
      .get(variant.id).stock;

  return {
    db,
    call,
    signUp,
    fillBag,
    order,
    stock,
    variant: variant.id,
    standard,
    express: express_,
  };
}

test('checkout options: every delivery method with the server-calculated total', async (t) => {
  const { call, fillBag } = await start(t);

  const bag = await fillBag(2); // $100
  const options = (await call('/api/checkout/options', { cookies: [bag] }))
    .body;
  assert.deepEqual(
    options.methods.map((m) => [m.shippingCents, m.totalCents]),
    [
      [800, 10800],
      [2000, 12000],
    ],
  );
  assert.deepEqual(options.payment, { name: 'simulated', isSimulation: true });

  await fillBag(1, [bag]); // $150 reaches free standard shipping
  const free = (await call('/api/checkout/options', { cookies: [bag] })).body;
  assert.deepEqual(
    free.methods.map((m) => [m.shippingCents, m.totalCents]),
    [
      [0, 15000],
      [2000, 17000],
    ],
  );
});

test('a guest order: server prices, stock taken, bag emptied, access only with the token', async (t) => {
  const { db, call, fillBag, order, stock, variant } = await start(t);
  const bag = await fillBag(2);

  // A total sent by the client is ignored.
  const placed = await order([bag], { totalCents: 1, subtotalCents: 1 });
  assert.equal(placed.status, 201);
  const { order: created, accessToken } = placed.body;

  assert.match(created.orderNumber, /^MER-[A-Z2-9]{8}$/);
  assert.deepEqual(
    [
      created.status,
      created.paymentStatus,
      created.subtotalCents,
      created.shippingCents,
      created.totalCents,
    ],
    ['paid', 'paid', 10000, 800, 10800],
  );
  assert.deepEqual(
    created.items.map((i) => [i.quantity, i.unitPriceCents, i.lineTotalCents]),
    [[2, 5000, 10000]],
  );
  assert.equal(created.shippingAddress.city, 'Paris');

  assert.equal(stock(), 1);
  assert.deepEqual(
    (await call('/api/cart', { cookies: [bag] })).body.items,
    [],
  ); // bag emptied

  const payment = db
    .prepare(
      'SELECT provider, provider_ref AS ref, status, amount_cents AS amount FROM payments',
    )
    .get();
  assert.deepEqual(payment, {
    provider: 'simulated',
    ref: `SIM-${created.orderNumber}`,
    status: 'succeeded',
    amount: 10800,
  });

  // The order is a snapshot: a later price change does not touch it.
  db.prepare('UPDATE products SET price_cents = 9900').run();
  const url = `/api/orders/${created.orderNumber}`;
  const withToken = await call(`${url}?token=${accessToken}`);
  assert.equal(withToken.status, 200);
  assert.equal(withToken.body.order.totalCents, 10800);
  assert.equal(withToken.body.order.items[0].unitPriceCents, 5000);

  // Without the token, or with a wrong one, it looks like the order does not exist.
  assert.equal((await call(url)).status, 404);
  assert.equal((await call(`${url}?token=wrong`)).status, 404);
  assert.equal(
    (await call(`/api/orders/MER-NOSUCHNO?token=${accessToken}`)).status,
    404,
  );
  assert.ok(variant);
});

test('a discount code is applied to the order and counted', async (t) => {
  const { db, call, fillBag, order } = await start(t);
  const bag = await fillBag(2);
  await call('/api/cart/discount', {
    method: 'PUT',
    cookies: [bag],
    body: { code: 'welcome10' },
  });

  const placed = await order([bag]);
  assert.equal(placed.status, 201);
  assert.deepEqual(
    [
      placed.body.order.discountCode,
      placed.body.order.discountCents,
      placed.body.order.totalCents,
    ],
    ['WELCOME10', 1000, 9800], // $100 - $10 + $8 shipping
  );
  assert.equal(
    db
      .prepare("SELECT used_count FROM discount_codes WHERE code = 'WELCOME10'")
      .get().used_count,
    1,
  );
});

test('a declined payment gives back the stock, the bag and the discount use, and can be retried', async (t) => {
  const { db, call, fillBag, order, stock } = await start(t);
  const bag = await fillBag(2);
  await call('/api/cart/discount', {
    method: 'PUT',
    cookies: [bag],
    body: { code: 'WELCOME10' },
  });

  const declined = await order([bag], { paymentOutcome: 'declined' });
  assert.equal(declined.status, 402);
  assert.equal(declined.body.error.code, 'payment_failed');

  assert.equal(stock(), 3); // stock is back
  assert.equal(
    db
      .prepare("SELECT used_count FROM discount_codes WHERE code = 'WELCOME10'")
      .get().used_count,
    0,
  );
  const cart = (await call('/api/cart', { cookies: [bag] })).body;
  assert.deepEqual(
    [cart.items[0].quantity, cart.discount.code],
    [2, 'WELCOME10'],
  ); // bag and code restored

  // The failed attempt stays on record as cancelled.
  assert.deepEqual(
    db
      .prepare(
        'SELECT o.status, o.payment_status AS pay, p.status AS payment FROM orders o JOIN payments p ON p.order_id = o.id',
      )
      .get(),
    { status: 'cancelled', pay: 'failed', payment: 'failed' },
  );

  const retry = await order([bag]); // same bag, now approved
  assert.equal(retry.status, 201);
  assert.equal(stock(), 1);
});

test('bad input, a missing bag and a changed stock are all refused without side effects', async (t) => {
  const { db, call, fillBag, order, stock } = await start(t);

  assert.equal((await order([])).body.error.code, 'empty_cart'); // no bag at all

  const bag = await fillBag(3);
  const empty = await call('/api/checkout/orders', {
    method: 'POST',
    cookies: [bag],
    body: {},
  });
  assert.equal(empty.status, 422);
  for (const field of [
    'email',
    'fullName',
    'line1',
    'city',
    'postalCode',
    'country',
    'deliveryMethodId',
  ]) {
    assert.ok(empty.body.error.fields[field], field);
  }

  const badMethod = await order([bag], { deliveryMethodId: 999999 });
  assert.equal(badMethod.status, 422);
  assert.ok(badMethod.body.error.fields.deliveryMethodId);

  // Someone else bought most of the stock after this customer filled the bag.
  db.prepare('UPDATE product_variants SET stock = 1 WHERE id = ?').run(
    (await call('/api/cart', { cookies: [bag] })).body.items[0].variantId,
  );
  const changed = await order([bag]);
  assert.equal(changed.status, 422);
  assert.equal(changed.body.error.code, 'cart_changed');
  assert.equal(stock(), 1); // untouched
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM orders').get().n, 0); // nothing was written
});

test('submitting twice at once creates exactly one order', async (t) => {
  const { db, fillBag, order, stock } = await start(t);
  const bag = await fillBag(2);

  const results = await Promise.all([order([bag]), order([bag])]);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 422]);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM orders').get().n, 1);
  assert.equal(stock(), 1); // taken once, not twice
});

test('a signed-in user sees their own orders, and nobody else does', async (t) => {
  const { call, signUp, fillBag, order } = await start(t);
  const alice = await signUp('alice@example.com');
  const bob = await signUp('bob@example.com');

  await fillBag(1, [alice]);
  const placed = await order([alice]);
  assert.equal(placed.status, 201);
  const number = placed.body.order.orderNumber;

  const list = (await call('/api/orders', { cookies: [alice] })).body.items;
  assert.deepEqual(
    list.map((o) => [o.orderNumber, o.status, o.itemCount, o.totalCents]),
    [[number, 'paid', 1, 5800]],
  );

  assert.equal(
    (await call(`/api/orders/${number}`, { cookies: [alice] })).status,
    200,
  ); // no token needed
  assert.equal(
    (await call(`/api/orders/${number}`, { cookies: [bob] })).status,
    404,
  );
  assert.deepEqual(
    (await call('/api/orders', { cookies: [bob] })).body.items,
    [],
  );
  assert.equal((await call('/api/orders')).status, 401);

  // A guest order does not show up in anyone's list.
  const guest = await fillBag(1);
  assert.equal((await order([guest])).status, 201);
  assert.equal(
    (await call('/api/orders', { cookies: [alice] })).body.items.length,
    1,
  );
});

test('without a payment provider (production) nothing can be ordered and nothing changes', async (t) => {
  const { call, fillBag, order, stock } = await start(t, { provider: null });
  const bag = await fillBag(2);

  const options = (await call('/api/checkout/options', { cookies: [bag] }))
    .body;
  assert.equal(options.payment, null);

  const refused = await order([bag]);
  assert.equal(refused.status, 503);
  assert.equal(refused.body.error.code, 'payments_unavailable');
  assert.equal(stock(), 3);
  assert.equal(
    (await call('/api/cart', { cookies: [bag] })).body.items[0].quantity,
    2,
  ); // bag untouched
});
