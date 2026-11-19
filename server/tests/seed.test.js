import { test } from 'node:test';
import assert from 'node:assert/strict';

import { openDatabase } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrate.js';
import { seedCatalog, countRows } from '../src/db/seed/seed.js';

function seededDb() {
  const db = openDatabase(':memory:');
  runMigrations(db);
  seedCatalog(db);
  return db;
}

function stockOf(db, sku) {
  return db.prepare('SELECT stock FROM product_variants WHERE sku = ?').get(sku)
    .stock;
}

test('seed loads the expected catalog', () => {
  const db = seededDb();
  assert.deepEqual(countRows(db), {
    categories: 10,
    colors: 6,
    collections: 3,
    products: 20,
    product_variants: 205, // 19 products x 2 colors + 1 product x 3 colors, times 5 sizes
    delivery_methods: 2,
    discount_codes: 2,
  });
  assert.deepEqual(db.pragma('foreign_key_check'), []);
});

test('running the seed twice changes nothing', () => {
  const db = seededDb();
  const first = countRows(db);
  seedCatalog(db);
  assert.deepEqual(countRows(db), first);
});

test('stock matches the frontend simulation', () => {
  const db = seededDb();
  assert.equal(stockOf(db, 'MER-001-BON-XS'), 2); // low stock
  assert.equal(stockOf(db, 'MER-001-INK-M'), 3); // low stock
  assert.equal(stockOf(db, 'MER-001-BON-S'), 12); // plenty
  assert.equal(stockOf(db, 'MER-002-INK-XL'), 0); // sold out
});

test('re-running the seed does not overwrite edited stock', () => {
  const db = seededDb();
  db.prepare(
    "UPDATE product_variants SET stock = 99 WHERE sku = 'MER-001-BON-S'",
  ).run();
  seedCatalog(db);
  assert.equal(stockOf(db, 'MER-001-BON-S'), 99);
});

test('reset reloads the catalog from scratch', () => {
  const db = seededDb();
  db.prepare(
    "UPDATE product_variants SET stock = 99 WHERE sku = 'MER-001-BON-S'",
  ).run();
  const counts = seedCatalog(db, { reset: true });
  assert.equal(counts.products, 20);
  assert.equal(counts.product_variants, 205);
  assert.equal(stockOf(db, 'MER-001-BON-S'), 12);
});

test('every product sits in a category of its own department', () => {
  const db = seededDb();
  const mismatched = db
    .prepare(
      `SELECT COUNT(*) AS n FROM products p
       JOIN categories c ON c.id = p.category_id
       WHERE c.department <> p.department`,
    )
    .get().n;
  assert.equal(mismatched, 0);
});

test('collections and best sellers are assigned', () => {
  const db = seededDb();
  const sizes = db
    .prepare(
      `SELECT c.slug, COUNT(*) AS n FROM products p
       JOIN collections c ON c.id = p.collection_id GROUP BY c.slug ORDER BY c.slug`,
    )
    .all();
  assert.deepEqual(sizes, [
    { slug: 'dawn', n: 7 },
    { slug: 'dusk', n: 7 },
    { slug: 'meridiem', n: 6 },
  ]);
  assert.equal(
    db.prepare('SELECT COUNT(*) AS n FROM products WHERE is_featured = 1').get()
      .n,
    6,
  );
});
