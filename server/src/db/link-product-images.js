import { existsSync, readdirSync } from 'node:fs';

const FOLDER = new URL(
  '../../../client/public/images/products/',
  import.meta.url,
);
const PREFIX = '/images/products/';
const FILE = /^(.+)-(\d+)\.(jpe?g|png|webp|avif)$/i;

export function linkProductImages(db) {
  const files = existsSync(FOLDER) ? readdirSync(FOLDER) : [];
  const bySlug = new Map();

  for (const file of files) {
    const match = FILE.exec(file);
    if (!match) continue;

    const slug = match[1].toLowerCase();

    if (!bySlug.has(slug)) bySlug.set(slug, []);

    bySlug.get(slug).push({
      file,
      order: Number(match[2]),
    });
  }

  const products = db.prepare('SELECT id, slug, name FROM products').all();

  db.transaction(() => {
    db.prepare(
      "DELETE FROM product_images WHERE url LIKE '/images/products/%'",
    ).run();

    const insert = db.prepare(`
      INSERT INTO product_images (product_id, url, alt, sort_order)
      VALUES (?, ?, ?, ?)
    `);

    for (const product of products) {
      const photos = (bySlug.get(product.slug) ?? []).sort(
        (a, b) => a.order - b.order,
      );

      for (const photo of photos) {
        insert.run(product.id, PREFIX + photo.file, product.name, photo.order);
      }
    }
  })();

  console.log(`Product images linked. Products checked: ${products.length}`);
}
