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

  async function call(method, path, { cookie, body } = {}) {
    const response = await fetch(base + path, {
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

  const womenCategory = db
    .prepare(
      "SELECT id FROM categories WHERE department = 'women' ORDER BY id LIMIT 1",
    )
    .get().id;
  const colorId = db
    .prepare('SELECT id FROM colors ORDER BY id LIMIT 1')
    .get().id;

  return { db, call, signUp, admin, womenCategory, colorId };
}

const NEW_COAT = (categoryId) => ({
  name: 'Test Coat',
  department: 'women',
  categoryId,
  priceCents: 12000,
});

test('every write route: signed out gets 401, a customer 403, and nothing changes', async (t) => {
  const { db, call, signUp, colorId } = await start(t);
  const customer = await signUp('customer@example.com');
  const before = db
    .prepare('SELECT name FROM products WHERE id = 1')
    .get().name;

  const attempts = [
    ['POST', '/api/admin/products', { name: 'X' }],
    ['PATCH', '/api/admin/products/1', { name: 'Hacked' }],
    ['DELETE', '/api/admin/products/1'],
    [
      'POST',
      '/api/admin/products/1/variants',
      { colorId, size: 'M', stock: 1 },
    ],
    ['PATCH', '/api/admin/variants/1', { stock: 999 }],
    ['DELETE', '/api/admin/variants/1'],
    ['POST', '/api/admin/products/1/images', { url: '/x.jpg' }],
    ['DELETE', '/api/admin/images/1'],
  ];
  for (const [method, path, body] of attempts) {
    assert.equal(
      (await call(method, path, { body })).status,
      401,
      `${method} ${path} signed out`,
    );
    assert.equal(
      (await call(method, path, { body, cookie: customer })).status,
      403,
      `${method} ${path} customer`,
    );
  }

  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM products').get().n, 20);
  assert.equal(
    db.prepare('SELECT name FROM products WHERE id = 1').get().name,
    before,
  );
});

test('create: slug from the name, defaults, duplicate slug 409, bad input 422', async (t) => {
  const { call, admin, womenCategory } = await start(t);
  const cookie = await admin();
  const post = (body) => call('POST', '/api/admin/products', { cookie, body });

  const created = await post(NEW_COAT(womenCategory));
  assert.equal(created.status, 201);
  const product = created.body.product;
  assert.deepEqual(
    [product.slug, product.isActive, product.isNew, product.variants.length],
    ['test-coat', true, false, 0],
  );

  assert.equal((await post(NEW_COAT(womenCategory))).status, 409); // same name, same slug

  assert.equal(
    (await post({ ...NEW_COAT(womenCategory), name: '' })).status,
    422,
  );
  assert.equal(
    (await post({ ...NEW_COAT(womenCategory), name: 'A', priceCents: -5 }))
      .status,
    422,
  );
  assert.equal(
    (await post({ ...NEW_COAT(womenCategory), name: 'B', priceCents: 12.5 }))
      .status,
    422,
  );
  assert.equal(
    (await post({ ...NEW_COAT(womenCategory), name: 'C', department: 'men' }))
      .body.error.code,
    'category_mismatch',
  );
  // compare-at price must be higher than the price
  assert.equal(
    (await post({ ...NEW_COAT(womenCategory), name: 'D', compareAtCents: 100 }))
      .status,
    422,
  );
});

test('variants and stock: add, duplicate 409, stock update, bad stock 422, delete', async (t) => {
  const { call, admin, womenCategory, colorId } = await start(t);
  const cookie = await admin();
  const { product } = (
    await call('POST', '/api/admin/products', {
      cookie,
      body: NEW_COAT(womenCategory),
    })
  ).body;
  const path = `/api/admin/products/${product.id}`;

  const added = await call('POST', `${path}/variants`, {
    cookie,
    body: { colorId, size: 'M', stock: 4 },
  });
  assert.equal(added.status, 201);
  assert.equal(
    (
      await call('POST', `${path}/variants`, {
        cookie,
        body: { colorId, size: 'M', stock: 1 },
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await call('POST', `${path}/variants`, {
        cookie,
        body: { colorId: 9999, size: 'L', stock: 1 },
      })
    ).status,
    422,
  );

  let detail = (await call('GET', path, { cookie })).body.product;
  assert.deepEqual(
    detail.variants.map((v) => [v.size, v.stock]),
    [['M', 4]],
  );
  assert.match(detail.variants[0].sku, /^MER-\d{3}-[A-Z]{3}-M$/);

  const variantPath = `/api/admin/variants/${added.body.id}`;
  assert.equal(
    (await call('PATCH', variantPath, { cookie, body: { stock: 9 } })).status,
    204,
  );
  assert.equal(
    (await call('PATCH', variantPath, { cookie, body: { stock: -1 } })).status,
    422,
  );
  assert.equal(
    (
      await call('PATCH', '/api/admin/variants/99999', {
        cookie,
        body: { stock: 1 },
      })
    ).status,
    404,
  );
  detail = (await call('GET', path, { cookie })).body.product;
  assert.equal(detail.variants[0].stock, 9);

  assert.equal((await call('DELETE', variantPath, { cookie })).status, 204);
  assert.equal((await call('DELETE', variantPath, { cookie })).status, 404);
});

test('update: partial changes, archive, mismatch and duplicate slug, unknown fields ignored', async (t) => {
  const { db, call, admin } = await start(t);
  const cookie = await admin();
  const patch = (body, id = 1) =>
    call('PATCH', `/api/admin/products/${id}`, { cookie, body });

  const changed = await patch({
    name: 'Renamed',
    priceCents: 13000,
    isActive: false,
  });
  assert.equal(changed.status, 200);
  const p = changed.body.product;
  assert.deepEqual(
    [p.name, p.priceCents, p.isActive],
    ['Renamed', 13000, false],
  );

  assert.equal((await patch({ isActive: true })).body.product.isActive, true);
  assert.equal((await patch({})).status, 200); // nothing to change is fine

  const otherSlug = db
    .prepare('SELECT slug FROM products WHERE id = 2')
    .get().slug;
  assert.equal((await patch({ slug: otherSlug })).status, 409);
  assert.equal((await patch({ slug: 'Not A Slug!' })).status, 422);

  const department = db
    .prepare('SELECT department FROM products WHERE id = 1')
    .get().department;
  const other = department === 'women' ? 'men' : 'women';
  assert.equal(
    (await patch({ department: other })).body.error.code,
    'category_mismatch',
  );

  // Fields that are not part of the schema never reach the database.
  const sneaky = await patch({ id: 999, role: 'admin', name: 'Still fine' });
  assert.deepEqual(
    [sneaky.status, sneaky.body.product.id, sneaky.body.product.name],
    [200, 1, 'Still fine'],
  );

  assert.equal((await patch({ name: 'x' }, 99999)).status, 404);
});

test('images: add, reject unsafe addresses, delete', async (t) => {
  const { call, admin, colorId } = await start(t);
  const cookie = await admin();
  const add = (body) =>
    call('POST', '/api/admin/products/1/images', { cookie, body });

  const added = await add({
    url: '/images/products/a-1.jpg',
    alt: 'Front',
    colorId,
  });
  assert.equal(added.status, 201);
  assert.equal((await add({ url: 'https://example.com/b.jpg' })).status, 201);

  for (const bad of [
    'javascript:alert(1)',
    '//evil.example/x.jpg',
    'http://example.com/x.jpg',
    'data:text/html,hi',
    '',
  ]) {
    assert.equal((await add({ url: bad })).status, 422, bad);
  }

  const images = (await call('GET', '/api/admin/products/1', { cookie })).body
    .product.images;
  assert.deepEqual(
    images.map((i) => i.url),
    ['/images/products/a-1.jpg', 'https://example.com/b.jpg'],
  );

  assert.equal(
    (await call('DELETE', `/api/admin/images/${added.body.id}`, { cookie }))
      .status,
    204,
  );
  assert.equal(
    (await call('DELETE', `/api/admin/images/${added.body.id}`, { cookie }))
      .status,
    404,
  );
});

test('delete: removes the product and its variants; 404 after; unknown id 404', async (t) => {
  const { db, call, admin } = await start(t);
  const cookie = await admin();

  assert.equal(
    (await call('DELETE', '/api/admin/products/3', { cookie })).status,
    204,
  );
  assert.equal(
    (await call('GET', '/api/admin/products/3', { cookie })).status,
    404,
  );
  assert.equal(
    db
      .prepare(
        'SELECT COUNT(*) AS n FROM product_variants WHERE product_id = 3',
      )
      .get().n,
    0,
  );
  assert.equal(
    (await call('DELETE', '/api/admin/products/3', { cookie })).status,
    404,
  );
});

test('delete: a product that was ordered can still be deleted, and the order keeps its snapshot', async (t) => {
  const { db, call, admin } = await start(t);
  const cookie = await admin();

  const variant = db
    .prepare(
      'SELECT id, sku, product_id AS productId FROM product_variants ORDER BY id LIMIT 1',
    )
    .get();
  const orderId = Number(
    db
      .prepare(
        `INSERT INTO orders (order_number, email, status, payment_status, shipping_address, delivery_method_name,
                             subtotal_cents, shipping_cents, total_cents)
         VALUES ('MER-ZZZZZZZZ', 'b@example.com', 'paid', 'paid', '{}', 'Standard', 5000, 0, 5000)`,
      )
      .run().lastInsertRowid,
  );
  db.prepare(
    `INSERT INTO order_items (order_id, variant_id, product_name, sku, size, color_name, unit_price_cents, quantity)
     VALUES (?, ?, 'Snapshot Coat', ?, 'M', 'Ink', 5000, 1)`,
  ).run(orderId, variant.id, variant.sku);

  assert.equal(
    (
      await call('DELETE', `/api/admin/products/${variant.productId}`, {
        cookie,
      })
    ).status,
    204,
  );

  const item = db
    .prepare(
      'SELECT product_name AS name, variant_id AS variantId FROM order_items WHERE order_id = ?',
    )
    .get(orderId);
  assert.deepEqual([item.name, item.variantId], ['Snapshot Coat', null]);
});
