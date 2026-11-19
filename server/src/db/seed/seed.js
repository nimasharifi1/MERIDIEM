import {
  SIZES,
  DEPARTMENTS,
  CATEGORY_NAMES,
  COLORS,
  PRODUCTS,
  COLLECTIONS,
  BEST_SELLER_IDS,
  DELIVERY_METHODS,
  DISCOUNT_CODES,
  simulatedStock,
} from './data.js';

// Tables the seed fills, in the order shown by the summary.
const SEEDED_TABLES = [
  'categories',
  'colors',
  'collections',
  'products',
  'product_variants',
  'delivery_methods',
  'discount_codes',
];

/*
  Removes catalog data so it can be loaded fresh. Orders are kept: their items
  are snapshots, and the variant link simply becomes NULL.
  Deleting products cascades to variants, images, wishlist rows and cart items.
*/
function wipeCatalog(db) {
  db.exec(`
    DELETE FROM products;
    DELETE FROM collections;
    DELETE FROM categories;
    DELETE FROM colors;
    DELETE FROM delivery_methods;
    DELETE FROM discount_codes;
  `);
}

export function countRows(db) {
  const counts = {};
  for (const table of SEEDED_TABLES) {
    // Table names come from the constant above, not from user input.
    counts[table] = db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n;
  }
  return counts;
}

/*
  Loads the development catalog. Safe to run repeatedly: every insert is
  "if missing", so values changed later (for example stock edited in the admin)
  are never overwritten. Pass { reset: true } to wipe and reload.

  The whole thing runs in one transaction: it either fully applies or not at all.
*/
export function seedCatalog(db, { reset = false } = {}) {
  const run = db.transaction(() => {
    if (reset) wipeCatalog(db);

    // Categories: every department has every category.
    const insertCategory = db.prepare(
      `INSERT INTO categories (department, name, slug, sort_order)
       VALUES (?, ?, ?, ?) ON CONFLICT (slug) DO NOTHING`,
    );
    for (const department of DEPARTMENTS) {
      CATEGORY_NAMES.forEach((name, index) => {
        insertCategory.run(
          department,
          name,
          `${department}-${name.toLowerCase()}`,
          index,
        );
      });
    }
    const categoryIdBySlug = db.prepare(
      'SELECT id FROM categories WHERE slug = ?',
    );

    // Colors
    const insertColor = db.prepare(
      'INSERT INTO colors (name, hex) VALUES (?, ?) ON CONFLICT (name) DO NOTHING',
    );
    for (const color of Object.values(COLORS))
      insertColor.run(color.name, color.hex);
    const colorIdByName = db.prepare('SELECT id FROM colors WHERE name = ?');

    // Collections
    const insertCollection = db.prepare(
      `INSERT INTO collections (slug, name, tagline, description, image_url, sort_order)
       VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (slug) DO NOTHING`,
    );
    COLLECTIONS.forEach((collection, index) => {
      insertCollection.run(
        collection.slug,
        collection.name,
        collection.tagline,
        collection.description,
        collection.imageUrl,
        index,
      );
    });
    const collectionIdBySlug = db.prepare(
      'SELECT id FROM collections WHERE slug = ?',
    );

    const collectionSlugOfProduct = new Map();
    for (const collection of COLLECTIONS) {
      for (const productId of collection.productIds) {
        collectionSlugOfProduct.set(productId, collection.slug);
      }
    }

    // Products and their variants. Ids are explicit so they match the ids the
    // frontend already uses (saved hearts, simulated stock).
    const insertProduct = db.prepare(
      `INSERT INTO products (id, slug, name, description, department, category_id, collection_id,
                             price_cents, compare_at_cents, material, care, size_guide,
                             is_new, is_featured)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT DO NOTHING`,
    );
    const insertVariant = db.prepare(
      `INSERT INTO product_variants (product_id, color_id, size, sku, stock)
       VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`,
    );

    for (const product of PRODUCTS) {
      const categoryId = categoryIdBySlug.get(
        `${product.department}-${product.category.toLowerCase()}`,
      ).id;
      const collectionSlug = collectionSlugOfProduct.get(product.id);
      const collectionId = collectionSlug
        ? collectionIdBySlug.get(collectionSlug).id
        : null;

      insertProduct.run(
        product.id,
        product.slug,
        product.name,
        product.description,
        product.department,
        categoryId,
        collectionId,
        product.priceCents,
        product.compareAtCents,
        product.material,
        product.care,
        product.category === 'Trousers' ? 'bottoms' : 'tops',
        product.isNew ? 1 : 0,
        BEST_SELLER_IDS.includes(product.id) ? 1 : 0,
      );

      product.colors.forEach((colorKey, colorIndex) => {
        const color = COLORS[colorKey];
        const colorId = colorIdByName.get(color.name).id;
        SIZES.forEach((size, sizeIndex) => {
          const sku = `MER-${String(product.id).padStart(3, '0')}-${color.code}-${size}`;
          insertVariant.run(
            product.id,
            colorId,
            size,
            sku,
            simulatedStock(product.id, colorIndex, sizeIndex),
          );
        });
      });
    }

    // Delivery methods have no unique column, so check by name.
    const insertDelivery = db.prepare(
      `INSERT INTO delivery_methods (name, price_cents, free_over_cents, est_days_min, est_days_max)
       SELECT ?, ?, ?, ?, ?
       WHERE NOT EXISTS (SELECT 1 FROM delivery_methods WHERE name = ?)`,
    );
    for (const method of DELIVERY_METHODS) {
      insertDelivery.run(
        method.name,
        method.priceCents,
        method.freeOverCents,
        method.minDays,
        method.maxDays,
        method.name,
      );
    }

    // Demo discount codes
    const insertDiscount = db.prepare(
      `INSERT INTO discount_codes (code, type, value, min_subtotal_cents)
       VALUES (?, ?, ?, ?) ON CONFLICT (code) DO NOTHING`,
    );
    for (const discount of DISCOUNT_CODES) {
      insertDiscount.run(
        discount.code,
        discount.type,
        discount.value,
        discount.minSubtotalCents,
      );
    }
  });

  run();
  return countRows(db);
}
