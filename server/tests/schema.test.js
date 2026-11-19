import { test } from 'node:test';
import assert from 'node:assert/strict';

import { openDatabase } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrate.js';

// Every test gets its own empty in-memory database with the real schema.
function freshDb() {
  const db = openDatabase(':memory:');
  runMigrations(db);
  return db;
}

// A minimal category + color + product, for tests that need a variant.
function seedBasics(db) {
  const category = db
    .prepare(
      "INSERT INTO categories (department, name, slug) VALUES ('women', 'Knitwear', 'women-knitwear')",
    )
    .run().lastInsertRowid;
  const color = db
    .prepare("INSERT INTO colors (name, hex) VALUES ('Ink', '#1A1816')")
    .run().lastInsertRowid;
  const product = db
    .prepare(
      "INSERT INTO products (slug, name, department, category_id, price_cents) VALUES ('test-knit', 'Test Knit', 'women', ?, 10000)",
    )
    .run(category).lastInsertRowid;
  return { category, color, product };
}

function addVariant(db, { product, color }, size = 'M', stock = 5) {
  return db
    .prepare(
      'INSERT INTO product_variants (product_id, color_id, size, sku, stock) VALUES (?, ?, ?, ?, ?)',
    )
    .run(product, color, size, `SKU-${size}`, stock).lastInsertRowid;
}

test('migrations apply once and are idempotent', () => {
  const db = openDatabase(':memory:');
  assert.deepEqual(runMigrations(db), [
    '001_initial.sql',
    '002_collection_description.sql',
  ]);
  assert.deepEqual(runMigrations(db), []);
});

test('foreign keys are enforced', () => {
  const db = freshDb();
  assert.equal(db.pragma('foreign_keys', { simple: true }), 1);
  assert.throws(
    () =>
      db
        .prepare(
          "INSERT INTO products (slug, name, department, category_id, price_cents) VALUES ('x', 'X', 'women', 999, 100)",
        )
        .run(),
    /FOREIGN KEY/,
  );
});

test('stock can never be negative', () => {
  const db = freshDb();
  const basics = seedBasics(db);
  assert.throws(() => addVariant(db, basics, 'M', -1), /CHECK/);
});

test('the same product, color and size cannot be added twice', () => {
  const db = freshDb();
  const basics = seedBasics(db);
  addVariant(db, basics, 'M');
  assert.throws(
    () =>
      db
        .prepare(
          'INSERT INTO product_variants (product_id, color_id, size, sku, stock) VALUES (?, ?, ?, ?, ?)',
        )
        .run(basics.product, basics.color, 'M', 'SKU-OTHER', 1),
    /UNIQUE/,
  );
});

test('emails are unique regardless of letter case', () => {
  const db = freshDb();
  const insert = db.prepare(
    "INSERT INTO users (email, password_hash, name) VALUES (?, 'hash', 'Test')",
  );
  insert.run('Amelie@Example.com');
  assert.throws(() => insert.run('amelie@example.com'), /UNIQUE/);
});

test('a cart needs a user or a guest token', () => {
  const db = freshDb();
  assert.throws(
    () =>
      db
        .prepare('INSERT INTO carts (user_id, guest_token) VALUES (NULL, NULL)')
        .run(),
    /CHECK/,
  );
  db.prepare("INSERT INTO carts (guest_token) VALUES ('abc')").run();
});

test('deleting a product also deletes its variants', () => {
  const db = freshDb();
  const basics = seedBasics(db);
  addVariant(db, basics);
  db.prepare('DELETE FROM products WHERE id = ?').run(basics.product);
  assert.equal(
    db.prepare('SELECT COUNT(*) AS n FROM product_variants').get().n,
    0,
  );
});

test('order history survives deleting a variant', () => {
  const db = freshDb();
  const basics = seedBasics(db);
  const variant = addVariant(db, basics);

  const order = db
    .prepare(
      `INSERT INTO orders (order_number, email, shipping_address, delivery_method_name,
                           subtotal_cents, shipping_cents, total_cents)
       VALUES ('MER-1', 'a@example.com', '{}', 'Standard', 10000, 800, 10800)`,
    )
    .run().lastInsertRowid;

  db.prepare(
    `INSERT INTO order_items (order_id, variant_id, product_name, sku, size, color_name, unit_price_cents, quantity)
     VALUES (?, ?, 'Test Knit', 'SKU-M', 'M', 'Ink', 10000, 1)`,
  ).run(order, variant);

  db.prepare('DELETE FROM product_variants WHERE id = ?').run(variant);

  const item = db
    .prepare(
      'SELECT variant_id, product_name FROM order_items WHERE order_id = ?',
    )
    .get(order);
  assert.equal(item.variant_id, null);
  assert.equal(item.product_name, 'Test Knit');
});

test('orders reject unknown statuses', () => {
  const db = freshDb();
  assert.throws(
    () =>
      db
        .prepare(
          `INSERT INTO orders (order_number, email, status, shipping_address, delivery_method_name,
                               subtotal_cents, shipping_cents, total_cents)
           VALUES ('MER-2', 'a@example.com', 'teleported', '{}', 'Standard', 100, 0, 100)`,
        )
        .run(),
    /CHECK/,
  );
});
