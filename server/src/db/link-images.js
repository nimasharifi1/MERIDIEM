import { existsSync, readdirSync } from 'node:fs';

import db from './index.js';

/*
  Usage:  npm --prefix server run images:link

  Links the photos in client/public/images/products/ to products, by file name:
    <product-slug>-<number>.jpg      for example  oversized-wool-coat-1.jpg
  Number 1 is the main photo, 2 shows on hover, 3 and up fill the gallery.

  Safe to run again at any time: it makes the database match the folder.
  Only images under /images/products/ are touched, so images uploaded through
  the admin later (stored under /uploads/) are never affected.
  shortcut: one set of photos per product, whatever the color; per-color photos can come with the admin.
*/
const FOLDER = new URL(
  '../../../client/public/images/products/',
  import.meta.url,
);
const PREFIX = '/images/products/';
const FILE = /^(.+)-(\d+)\.(jpe?g|png|webp|avif)$/i;
const WANTED = [1, 2, 3];

const files = existsSync(FOLDER) ? readdirSync(FOLDER) : [];

const bySlug = new Map();
const unmatched = [];
for (const file of files) {
  const match = FILE.exec(file);
  if (!match) {
    if (file !== '.gitkeep') unmatched.push(file);
    continue;
  }
  const slug = match[1].toLowerCase();
  if (!bySlug.has(slug)) bySlug.set(slug, []);
  bySlug.get(slug).push({ file, order: Number(match[2]) });
}

const products = db
  .prepare('SELECT id, slug, name FROM products ORDER BY id')
  .all();

db.transaction(() => {
  db.prepare(
    "DELETE FROM product_images WHERE url LIKE '/images/products/%'",
  ).run();
  const insert = db.prepare(
    'INSERT INTO product_images (product_id, url, alt, sort_order) VALUES (?, ?, ?, ?)',
  );
  for (const product of products) {
    const mine = (bySlug.get(product.slug) ?? []).sort(
      (a, b) => a.order - b.order,
    );
    for (const { file, order } of mine)
      insert.run(product.id, PREFIX + file, product.name, order);
  }
})();

console.log('Product'.padEnd(32) + 'Photos  Still missing');
for (const product of products) {
  const have = new Set(
    (bySlug.get(product.slug) ?? []).map((photo) => photo.order),
  );
  const missing = WANTED.filter((n) => !have.has(n)).map(
    (n) => `${product.slug}-${n}.jpg`,
  );
  const count = `${WANTED.filter((n) => have.has(n)).length}/${WANTED.length}`;
  console.log(
    `  ${product.slug.padEnd(30)}${count.padEnd(8)}${missing.join('  ')}`,
  );
}

const known = new Set(products.map((p) => p.slug));
const stray = [...bySlug.keys()].filter((slug) => !known.has(slug));
if (stray.length > 0)
  console.log(`\nNot linked (no product has this slug): ${stray.join(', ')}`);
if (unmatched.length > 0)
  console.log(
    `Not linked (name must look like slug-1.jpg): ${unmatched.join(', ')}`,
  );

db.close();
