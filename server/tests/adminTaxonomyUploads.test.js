import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';

import { openDatabase } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrate.js';
import { seedCatalog } from '../src/db/seed/seed.js';
import { createAuth } from '../src/middleware/auth.js';
import { csrfGuard } from '../src/middleware/csrf.js';
import { createAuthRouter } from '../src/routes/auth.js';
import { createAdminRouter } from '../src/routes/admin.js';
import { uploadsStatic } from '../src/services/uploads.js';

process.env.SESSION_SECRET ??= 'test-secret-'.padEnd(48, 'x');
const { errorHandler } = await import('../src/middleware/errors.js');

const PASSWORD = 'correct horse battery';

const JPEG = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
  Buffer.alloc(200, 1),
]);
const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(100, 2),
]);
const WEBP = Buffer.concat([
  Buffer.from('RIFF'),
  Buffer.alloc(4),
  Buffer.from('WEBP'),
  Buffer.alloc(50, 3),
]);

async function start(t) {
  const db = openDatabase(':memory:');
  runMigrations(db);
  seedCatalog(db);
  const dir = mkdtempSync(path.join(os.tmpdir(), 'meridiem-up-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));

  const auth = createAuth(db);
  const app = express();
  app.use('/uploads', uploadsStatic(dir));
  app.use(express.json());
  app.use(csrfGuard);
  app.use(auth.loadUser);
  app.use('/api/auth', createAuthRouter({ db, secureCookie: false }));
  app.use(
    '/api/admin',
    auth.requireAdmin,
    createAdminRouter({ db, uploadDir: dir }),
  );
  app.use(errorHandler);

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const base = `http://127.0.0.1:${server.address().port}`;

  async function send(method, route, { cookie, body, type } = {}) {
    const isJson = body !== undefined && !Buffer.isBuffer(body);
    const response = await fetch(base + route, {
      method,
      headers: {
        'X-Requested-With': 'meridiem',
        ...(isJson
          ? { 'Content-Type': 'application/json' }
          : type
            ? { 'Content-Type': type }
            : {}),
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body: isJson ? JSON.stringify(body) : body,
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

  return { db, dir, base, send, signUp, admin };
}

test('the new routes are admin only: signed out 401, customer 403', async (t) => {
  const { send, signUp } = await start(t);
  const customer = await signUp('customer@example.com');

  const attempts = [
    ['GET', '/api/admin/taxonomy'],
    [
      'POST',
      '/api/admin/categories',
      { body: { department: 'women', name: 'X' } },
    ],
    ['PATCH', '/api/admin/collections/1', { body: { name: 'X' } }],
    ['DELETE', '/api/admin/colors/1'],
    ['POST', '/api/admin/uploads', { body: JPEG, type: 'image/jpeg' }],
  ];
  for (const [method, route, options = {}] of attempts) {
    assert.equal(
      (await send(method, route, options)).status,
      401,
      `${method} ${route} signed out`,
    );
    assert.equal(
      (await send(method, route, { ...options, cookie: customer })).status,
      403,
      `${method} ${route} customer`,
    );
  }
});

test('taxonomy read: every list with its usage counts', async (t) => {
  const { send, admin } = await start(t);
  const cookie = await admin();

  const { body } = await send('GET', '/api/admin/taxonomy', { cookie });
  assert.deepEqual(
    [body.categories.length, body.collections.length, body.colors.length],
    [10, 3, 6],
  );
  assert.equal(
    body.categories.reduce((sum, c) => sum + c.productCount, 0),
    20,
  );
  assert.equal(
    body.colors.reduce((sum, c) => sum + c.variantCount, 0),
    205,
  );
  assert.deepEqual(Object.keys(body.collections[0]).sort(), [
    'description',
    'id',
    'imageUrl',
    'name',
    'productCount',
    'slug',
    'sortOrder',
    'tagline',
  ]);
});

test('categories: create, duplicate, update, protected while used, delete', async (t) => {
  const { db, send, admin } = await start(t);
  const cookie = await admin();
  const api = (method, route, body) =>
    send(method, `/api/admin/categories${route}`, { cookie, body });

  const created = await api('POST', '', {
    department: 'women',
    name: 'Test Knits',
  });
  assert.equal(created.status, 201);
  const id = created.body.id;
  assert.equal(
    db.prepare('SELECT slug FROM categories WHERE id = ?').get(id).slug,
    'test-knits',
  );

  assert.equal(
    (await api('POST', '', { department: 'women', name: 'Test Knits' })).status,
    409,
  );
  assert.equal(
    (await api('POST', '', { department: 'women', name: '' })).status,
    422,
  );
  assert.equal(
    (await api('POST', '', { department: 'kids', name: 'K' })).status,
    422,
  );
  assert.equal(
    (
      await api('POST', '', {
        department: 'men',
        name: 'Bad',
        slug: 'Not A Slug',
      })
    ).status,
    422,
  );

  assert.equal(
    (await api('PATCH', `/${id}`, { name: 'Test Knitwear', sortOrder: 7 }))
      .status,
    204,
  );
  const row = db
    .prepare(
      'SELECT name, sort_order AS sortOrder FROM categories WHERE id = ?',
    )
    .get(id);
  assert.deepEqual([row.name, row.sortOrder], ['Test Knitwear', 7]);
  assert.equal((await api('PATCH', '/99999', { name: 'x' })).status, 404);

  // A category with products cannot move department or be deleted.
  const used = db
    .prepare('SELECT category_id AS id, department FROM products LIMIT 1')
    .get();
  const other = used.department === 'women' ? 'men' : 'women';
  const moved = await api('PATCH', `/${used.id}`, { department: other });
  assert.deepEqual([moved.status, moved.body.error.code], [409, 'in_use']);
  const blocked = await api('DELETE', `/${used.id}`);
  assert.deepEqual([blocked.status, blocked.body.error.code], [409, 'in_use']);

  assert.equal((await api('DELETE', `/${id}`)).status, 204);
  assert.equal((await api('DELETE', `/${id}`)).status, 404);
});

test('collections: create, bad image address, update, delete unlinks products', async (t) => {
  const { db, send, admin } = await start(t);
  const cookie = await admin();
  const api = (method, route, body) =>
    send(method, `/api/admin/collections${route}`, { cookie, body });

  const created = await api('POST', '', {
    name: 'Capsule',
    tagline: 'Small and sharp',
  });
  assert.equal(created.status, 201);
  const row = db
    .prepare(
      'SELECT slug, tagline, image_url AS imageUrl FROM collections WHERE id = ?',
    )
    .get(created.body.id);
  assert.deepEqual(
    [row.slug, row.tagline, row.imageUrl],
    ['capsule', 'Small and sharp', ''],
  );

  assert.equal(
    (await api('POST', '', { name: 'Evil', imageUrl: 'javascript:alert(1)' }))
      .status,
    422,
  );
  assert.equal(
    (await api('POST', '', { name: 'Evil2', imageUrl: '//evil.example/x.jpg' }))
      .status,
    422,
  );
  assert.equal(
    (
      await api('PATCH', `/${created.body.id}`, {
        imageUrl: '/images/collections/capsule.jpg',
      })
    ).status,
    204,
  );

  const used = db
    .prepare(
      'SELECT collection_id AS id FROM products WHERE collection_id IS NOT NULL LIMIT 1',
    )
    .get();
  assert.equal((await api('DELETE', `/${used.id}`)).status, 204);
  assert.equal(
    db
      .prepare('SELECT COUNT(*) AS n FROM products WHERE collection_id = ?')
      .get(used.id).n,
    0,
  );
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM products').get().n, 20); // products stay
});

test('colors: create, bad hex, duplicate, update, protected while used', async (t) => {
  const { db, send, admin } = await start(t);
  const cookie = await admin();
  const api = (method, route, body) =>
    send(method, `/api/admin/colors${route}`, { cookie, body });

  const created = await api('POST', '', { name: 'Test Teal', hex: '#1A8F8F' });
  assert.equal(created.status, 201);
  assert.equal(
    (await api('POST', '', { name: 'Test Teal', hex: '#000000' })).status,
    409,
  );
  assert.equal(
    (await api('POST', '', { name: 'Red', hex: 'red' })).status,
    422,
  );
  assert.equal(
    (await api('POST', '', { name: 'Short', hex: '#fff' })).status,
    422,
  );

  assert.equal(
    (await api('PATCH', `/${created.body.id}`, { hex: '#117777' })).status,
    204,
  );
  assert.equal(
    db.prepare('SELECT hex FROM colors WHERE id = ?').get(created.body.id).hex,
    '#117777',
  );

  const used = db
    .prepare('SELECT color_id AS id FROM product_variants LIMIT 1')
    .get();
  const blocked = await api('DELETE', `/${used.id}`);
  assert.deepEqual([blocked.status, blocked.body.error.code], [409, 'in_use']);

  assert.equal((await api('DELETE', `/${created.body.id}`)).status, 204);
});

test('upload: JPEG, PNG and WebP are stored under random names and served back', async (t) => {
  const { dir, base, send, admin } = await start(t);
  const cookie = await admin();

  for (const [bytes, type, extension] of [
    [JPEG, 'image/jpeg', 'jpg'],
    [PNG, 'image/png', 'png'],
    [WEBP, 'image/webp', 'webp'],
  ]) {
    const { status, body } = await send('POST', '/api/admin/uploads', {
      cookie,
      body: bytes,
      type,
    });
    assert.equal(status, 201);
    assert.match(
      body.url,
      new RegExp(`^/uploads/[0-9a-f]{24}\\.${extension}$`),
    );

    const stored = path.join(dir, path.basename(body.url));
    assert.ok(existsSync(stored));
    assert.deepEqual(readFileSync(stored), bytes);

    const served = await fetch(base + body.url);
    assert.equal(served.status, 200);
    assert.equal(served.headers.get('content-type'), type);
    assert.deepEqual(Buffer.from(await served.arrayBuffer()), bytes);
  }

  // Two uploads of the same file never share a name.
  const a = await send('POST', '/api/admin/uploads', {
    cookie,
    body: JPEG,
    type: 'image/jpeg',
  });
  const b = await send('POST', '/api/admin/uploads', {
    cookie,
    body: JPEG,
    type: 'image/jpeg',
  });
  assert.notEqual(a.body.url, b.body.url);
});

test('upload: refuses anything that is not really an image, and files that are too large', async (t) => {
  const { dir, send, admin } = await start(t);
  const cookie = await admin();
  const upload = (body, type) =>
    send('POST', '/api/admin/uploads', { cookie, body, type });

  // The Content-Type says image, the bytes say otherwise.
  const script = await upload(
    Buffer.from('<script>alert(1)</script>'),
    'image/jpeg',
  );
  assert.deepEqual(
    [script.status, script.body.error.code],
    [415, 'unsupported_type'],
  );
  assert.equal(
    (
      await upload(
        Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
        'image/png',
      )
    ).status,
    415,
  );

  // Real image bytes, but a Content-Type that is not accepted.
  assert.equal((await upload(JPEG, 'text/plain')).status, 415);
  assert.equal((await upload(JPEG, 'image/svg+xml')).status, 415);
  assert.equal((await upload(Buffer.alloc(0), 'image/jpeg')).status, 415);

  const huge = Buffer.concat([
    Buffer.from([0xff, 0xd8, 0xff]),
    Buffer.alloc(5 * 1024 * 1024),
  ]);
  assert.equal((await upload(huge, 'image/jpeg')).status, 413);

  assert.equal(existsSync(dir) ? readdirSync(dir).length : 0, 0); // nothing was stored
});
