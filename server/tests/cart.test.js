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
import { validateDiscount } from '../src/services/discounts.js';
import { HttpError } from '../src/utils/httpError.js';

// errors.js reads config.js, which insists on a SESSION_SECRET, and `node --test`
// does not load .env. So set one before importing it.
process.env.SESSION_SECRET ??= 'test-secret-'.padEnd(48, 'x');
const { errorHandler } = await import('../src/middleware/errors.js');

const PASSWORD = 'correct horse battery';

// "name=value" of one Set-Cookie header in a response (what a browser would send back).
const cookieOf = (response, name) =>
  response.cookies.find((c) => c.startsWith(`${name}=`))?.split(';')[0];

async function start(t) {
  const db = openDatabase(':memory:');
  runMigrations(db);
  seedCatalog(db);

  // Two controlled variants: `variant` has 3 in stock at $50; `soldOut` has none.
  const [first, second] = db
    .prepare(
      'SELECT MIN(id) AS id, product_id AS productId FROM product_variants GROUP BY product_id ORDER BY product_id LIMIT 2',
    )
    .all();
  db.prepare('UPDATE product_variants SET stock = 3 WHERE id = ?').run(
    first.id,
  );
  db.prepare('UPDATE products SET price_cents = 5000 WHERE id = ?').run(
    first.productId,
  );
  db.prepare('UPDATE product_variants SET stock = 0 WHERE id = ?').run(
    second.id,
  );

  const auth = createAuth(db);
  const app = express();
  app.use(express.json());
  app.use(csrfGuard);
  app.use(auth.loadUser);
  app.use('/api/auth', createAuthRouter({ db, secureCookie: false }));
  app.use('/api/cart', createCartRouter({ db, secureCookie: false }));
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

  const add = (cookies, variantId, quantity) =>
    call('/api/cart/items', {
      method: 'POST',
      cookies,
      body: quantity ? { variantId, quantity } : { variantId },
    });

  return {
    db,
    call,
    signUp,
    add,
    variant: first.id,
    soldOut: second.id,
    soldOutProduct: second.productId,
  };
}

test('a guest cart is created on the first add and priced by the server', async (t) => {
  const { call, add, variant } = await start(t);

  const empty = await call('/api/cart');
  assert.deepEqual(
    [empty.body.items, empty.body.subtotalCents, empty.body.canCheckout],
    [[], 0, false],
  );
  assert.equal(empty.cookies.length, 0); // looking at the bag creates nothing

  // A price sent by the client is ignored.
  const first = await call('/api/cart/items', {
    method: 'POST',
    body: { variantId: variant, quantity: 2, priceCents: 1 },
  });
  assert.equal(first.status, 200);
  assert.match(
    first.cookies.find((c) => c.startsWith('meridiem_cart=')),
    /HttpOnly/,
  );
  const guest = cookieOf(first, 'meridiem_cart');
  assert.deepEqual(
    [
      first.body.itemCount,
      first.body.subtotalCents,
      first.body.shippingCents,
      first.body.freeShippingRemainingCents,
    ],
    [2, 10000, 800, 5000],
  );

  // Adding the same size again makes one line; $150 reaches free shipping.
  const more = await add([guest], variant);
  assert.deepEqual(
    [
      more.body.items.length,
      more.body.items[0].quantity,
      more.body.shippingCents,
      more.body.freeShippingRemainingCents,
      more.body.totalCents,
    ],
    [1, 3, 0, null, 15000],
  );

  const over = await add([guest], variant);
  assert.equal(over.status, 422);
  assert.equal(over.body.error.code, 'quantity_limit');
  assert.match(over.body.error.message, /Only 3 left/);
});

test('quantity can be changed or removed, and only for items that are in the bag', async (t) => {
  const { call, add, variant, soldOut } = await start(t);
  const guest = cookieOf(await add([], variant, 2), 'meridiem_cart');
  const url = `/api/cart/items/${variant}`;

  assert.equal(
    (
      await call(url, {
        method: 'PATCH',
        cookies: [guest],
        body: { quantity: 1 },
      })
    ).body.itemCount,
    1,
  );
  assert.equal(
    (
      await call(url, {
        method: 'PATCH',
        cookies: [guest],
        body: { quantity: 4 },
      })
    ).status,
    422,
  ); // stock is 3
  assert.equal(
    (
      await call(url, {
        method: 'PATCH',
        cookies: [guest],
        body: { quantity: 0 },
      })
    ).status,
    422,
  );
  assert.equal(
    (
      await call(`/api/cart/items/${soldOut}`, {
        method: 'PATCH',
        cookies: [guest],
        body: { quantity: 1 },
      })
    ).status,
    404,
  );

  const removed = await call(url, { method: 'DELETE', cookies: [guest] });
  assert.deepEqual([removed.status, removed.body.items], [200, []]);
});

test('discount codes: apply, reject, remove, and re-check when the subtotal changes', async (t) => {
  const { call, add, variant } = await start(t);
  const guest = cookieOf(await add([], variant, 2), 'meridiem_cart'); // subtotal $100
  const put = (code) =>
    call('/api/cart/discount', {
      method: 'PUT',
      cookies: [guest],
      body: { code },
    });

  const ok = await put('welcome10'); // any letter case
  assert.deepEqual(ok.body.discount, { code: 'WELCOME10', amountCents: 1000 });
  assert.equal(ok.body.totalCents, 10000 - 1000 + 800);

  const bad = await put('NOPE');
  assert.equal(bad.status, 422);
  assert.ok(bad.body.error.fields.code);

  const removed = await call('/api/cart/discount', {
    method: 'DELETE',
    cookies: [guest],
  });
  assert.equal(removed.body.discount, null);

  assert.equal((await put('SAVE20')).body.discount.amountCents, 2000); // needs $100 or more
  const lower = await call(`/api/cart/items/${variant}`, {
    method: 'PATCH',
    cookies: [guest],
    body: { quantity: 1 },
  });
  assert.equal(lower.body.discount, null); // $50 is below the minimum
  assert.match(lower.body.discountWarning, /Spend \$100/);

  // The code is still stored, so it applies again; free shipping counts the total after discount.
  const back = await call(`/api/cart/items/${variant}`, {
    method: 'PATCH',
    cookies: [guest],
    body: { quantity: 3 },
  });
  assert.deepEqual(
    [back.body.discount.amountCents, back.body.shippingCents],
    [2000, 800],
  ); // $150 - $20 = $130 < $150
});

test('validateDiscount rejects expired, not-started, used-up and inactive codes', () => {
  const db = openDatabase(':memory:');
  runMigrations(db);
  seedCatalog(db);

  const insert = db.prepare(
    `INSERT INTO discount_codes (code, type, value, min_subtotal_cents, max_uses, used_count, starts_at, expires_at, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  insert.run(
    'OLD',
    'percent',
    10,
    0,
    null,
    0,
    null,
    '2000-01-01T00:00:00.000Z',
    1,
  );
  insert.run(
    'FUTURE',
    'percent',
    10,
    0,
    null,
    0,
    '2999-01-01T00:00:00.000Z',
    null,
    1,
  );
  insert.run('FULL', 'percent', 10, 0, 1, 1, null, null, 1);
  insert.run('OFF', 'percent', 10, 0, null, 0, null, null, 0);
  insert.run('BIG', 'fixed', 5000, 0, null, 0, null, null, 1);

  const rejects = (code, pattern) =>
    assert.throws(
      () => validateDiscount(db, code, 10000),
      (e) => e instanceof HttpError && pattern.test(e.message),
    );
  rejects('OLD', /expired/);
  rejects('FUTURE', /not valid yet/);
  rejects('FULL', /redeemed/);
  rejects('OFF', /not valid/);
  rejects('NOPE', /not valid/);

  assert.equal(validateDiscount(db, 'welcome10', 1234).amountCents, 123); // 10% of $12.34, rounded
  assert.equal(validateDiscount(db, 'BIG', 3000).amountCents, 3000); // a fixed discount never exceeds the subtotal
});

test('signing in moves the guest bag into the account bag, capped at stock', async (t) => {
  const { db, call, signUp, add, variant } = await start(t);
  const session = await signUp('a@example.com');

  await add([session], variant, 2); // the user already has 2
  const guest = cookieOf(await add([], variant, 2), 'meridiem_cart'); // and a guest bag has 2 more

  const login = await call('/api/auth/login', {
    method: 'POST',
    cookies: [guest],
    body: { email: 'a@example.com', password: PASSWORD },
  });
  assert.equal(cookieOf(login, 'meridiem_cart'), 'meridiem_cart='); // cookie cleared

  const merged = await call('/api/cart', {
    cookies: [cookieOf(login, 'meridiem_sid')],
  });
  assert.equal(merged.body.items[0].quantity, 3); // 2 + 2, capped at the stock of 3
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM carts').get().n, 1); // the guest cart is gone
  assert.deepEqual(
    (await call('/api/cart', { cookies: [guest] })).body.items,
    [],
  );
});

test('sold-out and inactive products cannot be added, and stock changes show up as issues', async (t) => {
  const { db, call, add, variant, soldOut, soldOutProduct } = await start(t);

  const sold = await add([], soldOut);
  assert.equal(sold.status, 422);
  assert.equal(sold.body.error.code, 'out_of_stock');

  db.prepare('UPDATE products SET is_active = 0 WHERE id = ?').run(
    soldOutProduct,
  );
  assert.equal((await add([], soldOut)).status, 404);

  const guest = cookieOf(await add([], variant, 3), 'meridiem_cart');

  db.prepare('UPDATE product_variants SET stock = 1 WHERE id = ?').run(variant);
  let cart = (await call('/api/cart', { cookies: [guest] })).body;
  assert.deepEqual(
    [cart.items[0].issue, cart.items[0].available, cart.canCheckout],
    ['low_stock', 1, false],
  );

  db.prepare('UPDATE product_variants SET stock = 0 WHERE id = ?').run(variant);
  cart = (await call('/api/cart', { cookies: [guest] })).body;
  assert.deepEqual(
    [cart.items[0].issue, cart.canCheckout],
    ['unavailable', false],
  );
});

test('carts are private: other guests, other users and made-up cookies see nothing', async (t) => {
  const { call, signUp, add, variant } = await start(t);

  const guestA = cookieOf(await add([], variant, 2), 'meridiem_cart');
  const guestB = cookieOf(await add([], variant, 1), 'meridiem_cart');
  assert.equal(
    (await call('/api/cart', { cookies: [guestA] })).body.itemCount,
    2,
  );
  assert.equal(
    (await call('/api/cart', { cookies: [guestB] })).body.itemCount,
    1,
  );

  assert.deepEqual(
    (await call('/api/cart', { cookies: ['meridiem_cart=abc'] })).body.items,
    [],
  );

  const session = await signUp('a@example.com');
  assert.deepEqual(
    (await call('/api/cart', { cookies: [session] })).body.items,
    [],
  );
});
