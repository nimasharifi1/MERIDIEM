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

// errors.js reads config.js, which insists on a SESSION_SECRET, and `node --test`
// does not load .env. So set one before importing it.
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

  async function call(path, { cookie } = {}) {
    const response = await fetch(base + path, {
      headers: {
        'X-Requested-With': 'meridiem',
        ...(cookie ? { Cookie: cookie } : {}),
      },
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

  // Admins are made on the command line in real life; tests promote a user directly in the database.
  async function admin(email = 'admin@example.com') {
    const cookie = await signUp(email);
    db.prepare("UPDATE users SET role = 'admin' WHERE email = ?").run(email);
    return cookie;
  }

  return { db, call, signUp, admin };
}

test('every admin route: signed out gets 401, a customer 403, an admin 200', async (t) => {
  const { call, signUp, admin } = await start(t);
  const customer = await signUp('customer@example.com');
  const owner = await admin();

  for (const path of [
    '/api/admin/stats',
    '/api/admin/lookups',
    '/api/admin/products',
    '/api/admin/products/1',
  ]) {
    assert.equal((await call(path)).status, 401, `${path} signed out`);
    assert.equal(
      (await call(path, { cookie: customer })).status,
      403,
      `${path} customer`,
    );
    assert.equal(
      (await call(path, { cookie: owner })).status,
      200,
      `${path} admin`,
    );
  }
});

test('the role is read from the database on every request, not from the session', async (t) => {
  const { db, call, admin } = await start(t);
  const cookie = await admin();
  assert.equal((await call('/api/admin/stats', { cookie })).status, 200);

  db.prepare(
    "UPDATE users SET role = 'customer' WHERE email = 'admin@example.com'",
  ).run();
  assert.equal((await call('/api/admin/stats', { cookie })).status, 403); // same cookie, access gone at once
});

test('the product list includes archived products and can be searched', async (t) => {
  const { db, call, admin } = await start(t);
  const cookie = await admin();
  const list = async (query = '') =>
    (await call(`/api/admin/products?${query}`, { cookie })).body;

  const everything = await list();
  assert.equal(everything.total, 20);
  assert.equal(everything.items.length, 20);
  const first = everything.items[0];
  assert.deepEqual(Object.keys(first).sort(), [
    'category',
    'compareAtCents',
    'createdAt',
    'department',
    'id',
    'image',
    'isActive',
    'isFeatured',
    'isNew',
    'lowStockVariants',
    'name',
    'priceCents',
    'slug',
    'stockTotal',
    'variantCount',
  ]);

  db.prepare('UPDATE products SET is_active = 0 WHERE id = 1').run();
  assert.equal((await list()).total, 20); // admins still see it
  assert.equal((await list('status=active')).total, 19);
  const archived = await list('status=archived');
  assert.deepEqual(
    archived.items.map((p) => [p.id, p.isActive]),
    [[1, false]],
  );

  const name = db.prepare('SELECT name FROM products WHERE id = 2').get().name;
  const byName = await list(
    `q=${encodeURIComponent(name.toLowerCase().slice(0, 6))}`,
  );
  assert.ok(byName.items.some((p) => p.id === 2));

  const sku = db
    .prepare(
      'SELECT sku FROM product_variants WHERE product_id = 2 ORDER BY id LIMIT 1',
    )
    .get().sku;
  assert.deepEqual(
    (await list(`q=${encodeURIComponent(sku)}`)).items.map((p) => p.id),
    [2],
  );

  // % and _ are ordinary characters in a search, not wildcards.
  assert.equal((await list('q=%25')).total, 0);
  assert.equal((await list('q=_')).total, 0);

  const men = db
    .prepare("SELECT COUNT(*) AS n FROM products WHERE department = 'men'")
    .get().n;
  assert.equal((await list('department=men')).total, men);
  const category = db
    .prepare(
      'SELECT category_id AS id, COUNT(*) AS n FROM products GROUP BY category_id ORDER BY id LIMIT 1',
    )
    .get();
  assert.equal((await list(`categoryId=${category.id}`)).total, category.n);
});

test('stock filters: sold out means no variant in stock, low means some variant with 1 to 5 left', async (t) => {
  const { db, call, admin } = await start(t);
  const cookie = await admin();
  const list = async (query) =>
    (await call(`/api/admin/products?${query}`, { cookie })).body;

  db.prepare('UPDATE product_variants SET stock = 12').run();
  db.prepare(
    'UPDATE product_variants SET stock = 0 WHERE product_id = 3',
  ).run();
  db.prepare(
    'UPDATE product_variants SET stock = 2 WHERE id = (SELECT MIN(id) FROM product_variants WHERE product_id = 4)',
  ).run();

  const out = await list('stock=out');
  assert.deepEqual(
    out.items.map((p) => [p.id, p.stockTotal]),
    [[3, 0]],
  );

  const low = await list('stock=low');
  assert.deepEqual(
    low.items.map((p) => [p.id, p.lowStockVariants]),
    [[4, 1]],
  );
});

test('pagination, sorting and bad queries', async (t) => {
  const { call, admin } = await start(t);
  const cookie = await admin();
  const get = (query) => call(`/api/admin/products?${query}`, { cookie });

  const second = (await get('pageSize=5&page=2')).body;
  assert.deepEqual(
    [second.items.length, second.page, second.pageCount, second.total],
    [5, 2, 4, 20],
  );
  assert.equal((await get('pageSize=5&page=99')).body.page, 4); // too high: the last page

  const ascending = (await get('sort=price_asc')).body.items.map(
    (p) => p.priceCents,
  );
  assert.deepEqual(
    ascending,
    [...ascending].sort((a, b) => a - b),
  );
  const descending = (await get('sort=price_desc')).body.items.map(
    (p) => p.priceCents,
  );
  assert.deepEqual(
    descending,
    [...descending].sort((a, b) => b - a),
  );

  for (const bad of [
    'status=deleted',
    'sort=password',
    'page=0',
    'pageSize=100',
    'department=kids',
  ]) {
    assert.equal((await get(bad)).status, 422, bad);
  }
});

test('product detail: all fields, variants, images; works for archived; 404 and 422 otherwise', async (t) => {
  const { db, call, admin } = await start(t);
  const cookie = await admin();

  db.prepare(
    "INSERT INTO product_images (product_id, url, alt, sort_order) VALUES (1, '/images/products/x-1.jpg', 'x', 0)",
  ).run();
  db.prepare('UPDATE products SET is_active = 0 WHERE id = 1').run();

  const { status, body } = await call('/api/admin/products/1', { cookie });
  assert.equal(status, 200);
  const product = body.product;
  assert.deepEqual(
    [
      product.id,
      product.isActive,
      typeof product.categoryId,
      typeof product.priceCents,
    ],
    [1, false, 'number', 'number'],
  );
  assert.ok(product.variants.length > 0);
  assert.deepEqual(Object.keys(product.variants[0]).sort(), [
    'color',
    'colorHex',
    'colorId',
    'id',
    'size',
    'sku',
    'stock',
  ]);
  assert.deepEqual(
    product.images.map((i) => i.url),
    ['/images/products/x-1.jpg'],
  );

  assert.equal(
    (await call('/api/admin/products/999999', { cookie })).status,
    404,
  );
  assert.equal((await call('/api/admin/products/abc', { cookie })).status, 422);
});

test('lookups list categories, collections and colors', async (t) => {
  const { call, admin } = await start(t);
  const cookie = await admin();

  const { body } = await call('/api/admin/lookups', { cookie });
  assert.deepEqual(
    [body.categories.length, body.collections.length, body.colors.length],
    [10, 3, 6],
  );
  assert.deepEqual(Object.keys(body.categories[0]).sort(), [
    'department',
    'id',
    'name',
    'slug',
  ]);
  assert.deepEqual(Object.keys(body.colors[0]).sort(), ['hex', 'id', 'name']);
});

function addOrder(
  db,
  { number, status, payment, total, createdAt, items = [] },
) {
  const id = Number(
    db
      .prepare(
        `INSERT INTO orders (order_number, email, status, payment_status, shipping_address, delivery_method_name,
                             subtotal_cents, shipping_cents, total_cents, created_at)
         VALUES (?, 'buyer@example.com', ?, ?, '{}', 'Standard', ?, 0, ?, ?)`,
      )
      .run(number, status, payment, total, total, createdAt).lastInsertRowid,
  );
  for (const item of items) {
    db.prepare(
      'INSERT INTO order_items (order_id, product_name, sku, size, color_name, unit_price_cents, quantity) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ).run(id, item.name, 'SKU', 'M', 'Ink', item.price, item.quantity);
  }
}

test('dashboard statistics: only paid orders count as revenue; stock alerts ignore archived products', async (t) => {
  const { db, call, signUp, admin } = await start(t);
  const cookie = await admin();
  await signUp('one@example.com');
  await signUp('two@example.com');

  const ago = (ms) => new Date(Date.now() - ms).toISOString();
  const DAY = 86_400_000;
  addOrder(db, {
    number: 'MER-AAAAAAAA',
    status: 'paid',
    payment: 'paid',
    total: 10000,
    createdAt: ago(0),
    items: [{ name: 'Coat', price: 5000, quantity: 2 }],
  });
  addOrder(db, {
    number: 'MER-BBBBBBBB',
    status: 'delivered',
    payment: 'paid',
    total: 5000,
    createdAt: ago(10 * DAY),
    items: [{ name: 'Coat', price: 5000, quantity: 1 }],
  });
  addOrder(db, {
    number: 'MER-CCCCCCCC',
    status: 'shipped',
    payment: 'paid',
    total: 2000,
    createdAt: ago(40 * DAY),
  });
  addOrder(db, {
    number: 'MER-DDDDDDDD',
    status: 'cancelled',
    payment: 'failed',
    total: 9999,
    createdAt: ago(60_000),
  });
  addOrder(db, {
    number: 'MER-EEEEEEEE',
    status: 'refunded',
    payment: 'refunded',
    total: 3000,
    createdAt: ago(120_000),
  });

  // Controlled stock: everything 12, then one sold-out and one low variant on sale, and one low variant on an archived product.
  db.prepare('UPDATE product_variants SET stock = 12').run();
  const [a, b, c] = db
    .prepare(
      'SELECT MIN(id) AS id, product_id AS productId FROM product_variants GROUP BY product_id ORDER BY product_id LIMIT 3',
    )
    .all();
  db.prepare('UPDATE product_variants SET stock = 0 WHERE id = ?').run(a.id);
  db.prepare('UPDATE product_variants SET stock = 3 WHERE id = ?').run(b.id);
  db.prepare('UPDATE product_variants SET stock = 1 WHERE id = ?').run(c.id);
  db.prepare('UPDATE products SET is_active = 0 WHERE id = ?').run(c.productId);

  const stats = (await call('/api/admin/stats', { cookie })).body;

  assert.deepEqual(stats.revenue, {
    last7DaysCents: 10000,
    last30DaysCents: 15000,
    allTimeCents: 17000,
  });
  assert.deepEqual(
    [stats.orders.last7Days, stats.orders.last30Days, stats.orders.allTime],
    [1, 2, 3],
  );
  assert.deepEqual(stats.orders.byStatus, {
    pending: 0,
    paid: 1,
    processing: 0,
    shipped: 1,
    delivered: 1,
    cancelled: 1,
    refunded: 1,
  });
  assert.deepEqual(stats.customers, { total: 2, last30Days: 2 }); // the admin is not a customer

  assert.deepEqual(stats.products, {
    active: 19,
    archived: 1,
    outOfStockVariants: 1,
    lowStockVariants: 1,
  });
  assert.deepEqual(
    stats.lowStock.map((v) => [v.productId, v.stock]),
    [[b.productId, 3]],
  );

  assert.equal(stats.recentOrders[0].orderNumber, 'MER-AAAAAAAA');
  assert.deepEqual(stats.topProducts, [
    { name: 'Coat', units: 3, revenueCents: 15000 },
  ]);

  assert.equal(stats.revenueByDay.length, 14);
  const today = stats.revenueByDay.at(-1);
  assert.deepEqual(
    [today.date, today.revenueCents, today.orders],
    [new Date().toISOString().slice(0, 10), 10000, 1],
  );
  const tenDaysAgo = stats.revenueByDay.find(
    (day) =>
      day.date === new Date(Date.now() - 10 * DAY).toISOString().slice(0, 10),
  );
  assert.equal(tenDaysAgo.revenueCents, 5000);
});
