import { test } from 'node:test';
import assert from 'node:assert/strict';

import { openDatabase } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrate.js';
import { seedCatalog } from '../src/db/seed/seed.js';
import { HttpError } from '../src/utils/httpError.js';
import { parse } from '../src/utils/validate.js';
import { productQuery } from '../src/schemas/products.js';
import {
  listProducts,
  getProduct,
  listCollections,
  getCollection,
  getHome,
} from '../src/services/catalog.js';

function seededDb() {
  const db = openDatabase(':memory:');
  runMigrations(db);
  seedCatalog(db);
  return db;
}

// Goes through the real zod schema, like a request would (values are strings).
const list = (db, query = {}) => listProducts(db, parse(productQuery, query));
const slugs = (result) => result.items.map((item) => item.slug);

test('lists products with pagination, and clamps a page that is too high', () => {
  const db = seededDb();
  const first = list(db);
  assert.equal(first.total, 20);
  assert.equal(first.items.length, 12);
  assert.equal(first.pageCount, 2);
  assert.equal(first.items[0].variants.length, 10);
  assert.equal(list(db, { page: '2' }).items.length, 8);
  assert.equal(list(db, { page: '99' }).page, 2);
});

test('department and new-in scopes', () => {
  const db = seededDb();
  assert.equal(list(db, { department: 'women' }).total, 10);
  assert.equal(list(db, { department: 'men' }).total, 10);
  assert.equal(list(db, { isNew: '1' }).total, 9);
});

test('search matches name and material, and treats wildcards literally', () => {
  const db = seededDb();
  assert.equal(list(db, { q: 'linen' }).total, 2);
  assert.equal(list(db, { q: 'zzz' }).total, 0);
  assert.equal(list(db, { q: '_' }).total, 0);
});

test('category filter and price sort', () => {
  const db = seededDb();
  const result = list(db, { category: 'Knitwear', sort: 'price-asc' });
  assert.deepEqual(
    result.items.map((item) => item.priceCents),
    [27500, 29500, 31500, 41500],
  );
});

test('size and color must match on the same in-stock variant', () => {
  const db = seededDb();
  // MER-002-INK-XL is sold out, but the same jacket has XL in Umber.
  const ink = slugs(list(db, { size: 'XL', color: 'Ink' }));
  assert.equal(ink.includes('double-faced-jacket'), false);
  assert.equal(ink.includes('oversized-wool-coat'), true);
  assert.equal(
    slugs(list(db, { size: 'XL', color: 'Umber' })).includes(
      'double-faced-jacket',
    ),
    true,
  );
});

test('price range: min is inclusive, max is exclusive', () => {
  const db = seededDb();
  assert.equal(list(db, { maxPrice: '20000' }).total, 3);
  assert.equal(list(db, { minPrice: '80000' }).total, 2);
});

test('facets ignore the sidebar filters', () => {
  const db = seededDb();
  const { facets, total } = list(db, { category: 'Knitwear' });
  assert.equal(total, 4);
  assert.deepEqual(facets.categories, [
    'Outerwear',
    'Tailoring',
    'Knitwear',
    'Shirts',
    'Trousers',
  ]);
  assert.deepEqual(facets.sizes, ['XS', 'S', 'M', 'L', 'XL']);
  assert.equal(facets.colors.length, 6);
});

test('product detail has variants and related; inactive products are hidden', () => {
  const db = seededDb();
  const product = getProduct(db, 'oversized-wool-coat');
  assert.equal(product.variants.length, 10);
  assert.equal(product.related.length, 4);
  assert.equal(product.related[0].slug, 'belted-trench'); // same department and category
  assert.equal(getProduct(db, 'nope'), null);

  db.prepare('UPDATE products SET is_active = 0 WHERE id = 1').run();
  assert.equal(getProduct(db, 'oversized-wool-coat'), null);
  assert.equal(list(db).total, 19);
});

test('collections and home', () => {
  const db = seededDb();
  assert.deepEqual(
    listCollections(db).map((collection) => collection.slug),
    ['dawn', 'meridiem', 'dusk'],
  );
  assert.equal(getCollection(db, 'dusk').products.length, 7);
  assert.equal(getCollection(db, 'nope'), null);
  const home = getHome(db);
  assert.equal(home.collections.length, 3);
  assert.equal(home.bestSellers.length, 4);
});

test('an invalid query is rejected with a 422 and per-field messages', () => {
  assert.throws(
    () => parse(productQuery, { sort: 'bogus', page: '0' }),
    (error) =>
      error instanceof HttpError &&
      error.status === 422 &&
      'sort' in error.fields &&
      'page' in error.fields,
  );
});
