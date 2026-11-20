import { test } from 'node:test';
import assert from 'node:assert/strict';

import { openDatabase } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrate.js';
import { seedCatalog } from '../src/db/seed/seed.js';
import { HttpError } from '../src/utils/httpError.js';
import { parse } from '../src/utils/validate.js';
import {
  productCreate,
  productUpdate,
  variantInput,
  imageInput,
} from '../src/schemas/adminProducts.js';
import {
  createProduct,
  updateProduct,
  deleteProduct,
  addVariant,
  deleteVariant,
  setStock,
  addImage,
  deleteImage,
} from '../src/services/adminProducts.js';
import { getProduct } from '../src/services/catalog.js';

function seededDb() {
  const db = openDatabase(':memory:');
  runMigrations(db);
  seedCatalog(db);
  return db;
}

const idOf = (db, table, column, value) =>
  db.prepare(`SELECT id FROM ${table} WHERE ${column} = ?`).get(value).id;
const count = (db, table) =>
  db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n;
const rejects = (fn, status) =>
  assert.throws(
    fn,
    (error) => error instanceof HttpError && error.status === status,
  );

// Goes through the real zod schema, like a request body would.
function newProduct(db, extra = {}) {
  return createProduct(
    db,
    parse(productCreate, {
      name: 'Test Cardigan',
      department: 'women',
      categoryId: idOf(db, 'categories', 'slug', 'women-knitwear'),
      priceCents: 20000,
      variants: [
        { colorId: idOf(db, 'colors', 'name', 'Ink'), size: 'M', stock: 5 },
      ],
      ...extra,
    }),
  );
}

test('creating a product generates slug and SKU, and it appears in the catalog', () => {
  const db = seededDb();
  const { id, slug } = newProduct(db);
  assert.equal(slug, 'test-cardigan');
  assert.equal(getProduct(db, slug).variants[0].stock, 5);
  assert.equal(
    db.prepare('SELECT sku FROM product_variants WHERE product_id = ?').get(id)
      .sku,
    `MER-${String(id).padStart(3, '0')}-INK-M`,
  );
});

test('a clashing slug or a bad variant is rejected and leaves nothing behind', () => {
  const db = seededDb();
  newProduct(db);
  rejects(() => newProduct(db), 409); // same generated slug
  assert.equal(count(db, 'products'), 21);

  const ink = idOf(db, 'colors', 'name', 'Ink');
  const twice = { colorId: ink, size: 'S', stock: 1 };
  rejects(
    () => newProduct(db, { name: 'Other', variants: [twice, twice] }),
    409,
  );
  assert.equal(count(db, 'products'), 21); // rolled back
});

test('the category must belong to the product department', () => {
  const db = seededDb();
  rejects(() => newProduct(db, { department: 'men' }), 422);
  const { id } = newProduct(db);
  rejects(
    () => updateProduct(db, id, parse(productUpdate, { department: 'men' })),
    422,
  );
});

test('update is partial; archiving hides the product; bad values are refused', () => {
  const db = seededDb();
  const { id, slug } = newProduct(db);

  updateProduct(
    db,
    id,
    parse(productUpdate, { priceCents: 25000, name: 'Renamed' }),
  );
  const product = getProduct(db, slug); // the slug does not change on rename
  assert.equal(product.priceCents, 25000);
  assert.equal(product.name, 'Renamed');

  rejects(
    () => updateProduct(db, id, parse(productUpdate, { compareAtCents: 100 })),
    422,
  ); // not above price
  rejects(
    () => updateProduct(db, 9999, parse(productUpdate, { name: 'x' })),
    404,
  );

  updateProduct(db, id, parse(productUpdate, { isActive: false }));
  assert.equal(getProduct(db, slug), null);
});

test('stock can be set, and an unknown variant is a 404', () => {
  const db = seededDb();
  const { slug } = newProduct(db);
  const variantId = getProduct(db, slug).variants[0].id;
  setStock(db, variantId, 0);
  assert.equal(getProduct(db, slug).variants[0].stock, 0);
  rejects(() => setStock(db, 99999, 1), 404);
});

test('variants: add, no duplicates, unknown product or color, delete', () => {
  const db = seededDb();
  const { id, slug } = newProduct(db);
  const ink = idOf(db, 'colors', 'name', 'Ink');
  const large = parse(variantInput, { colorId: ink, size: 'L', stock: 2 });

  addVariant(db, id, large);
  assert.equal(getProduct(db, slug).variants.length, 2);
  rejects(() => addVariant(db, id, large), 409);
  rejects(() => addVariant(db, 9999, large), 404);
  rejects(
    () =>
      addVariant(
        db,
        id,
        parse(variantInput, { colorId: 9999, size: 'S', stock: 1 }),
      ),
    422,
  );

  deleteVariant(db, getProduct(db, slug).variants[1].id);
  assert.equal(getProduct(db, slug).variants.length, 1);
  rejects(() => deleteVariant(db, 99999), 404);
});

test('images are appended in order and can be deleted', () => {
  const db = seededDb();
  const { id, slug } = newProduct(db);

  addImage(db, id, parse(imageInput, { url: '/uploads/a.jpg', alt: 'A' }));
  const second = addImage(db, id, parse(imageInput, { url: '/uploads/b.jpg' }));
  assert.deepEqual(getProduct(db, slug).images, [
    '/uploads/a.jpg',
    '/uploads/b.jpg',
  ]);

  deleteImage(db, second);
  assert.deepEqual(getProduct(db, slug).images, ['/uploads/a.jpg']);
  rejects(() => deleteImage(db, second), 404);
  rejects(
    () => addImage(db, 9999, parse(imageInput, { url: '/uploads/c.jpg' })),
    404,
  );
});

test('deleting a product removes its variants and images', () => {
  const db = seededDb();
  const { id } = newProduct(db);
  addImage(db, id, parse(imageInput, { url: '/uploads/a.jpg' }));

  deleteProduct(db, id);
  assert.equal(
    db
      .prepare(
        'SELECT COUNT(*) AS n FROM product_variants WHERE product_id = ?',
      )
      .get(id).n,
    0,
  );
  assert.equal(
    db
      .prepare('SELECT COUNT(*) AS n FROM product_images WHERE product_id = ?')
      .get(id).n,
    0,
  );
  rejects(() => deleteProduct(db, id), 404);
});

test('validation: money must be whole non-negative cents, URLs must be safe, unknown keys are dropped', () => {
  const base = { name: 'X', department: 'men', categoryId: 1, priceCents: 100 };
  rejects(() => parse(productCreate, { ...base, priceCents: -5 }), 422);
  rejects(() => parse(productCreate, { ...base, priceCents: 1.5 }), 422);
  rejects(() => parse(productCreate, { ...base, slug: 'Not A Slug!' }), 422);
  rejects(() => parse(variantInput, { colorId: 1, size: 'M', stock: -1 }), 422);

  for (const url of [
    'javascript:alert(1)',
    'data:text/html,x',
    '//evil.example/x.jpg',
    'http://plain.example/x.jpg',
  ]) {
    rejects(() => parse(imageInput, { url }), 422);
  }

  const cleaned = parse(productCreate, { ...base, id: 999, role: 'admin' });
  assert.equal('id' in cleaned, false);
  assert.equal('role' in cleaned, false);
});
