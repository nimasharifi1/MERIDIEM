import { HttpError } from '../utils/httpError.js';

// Admin-side product management. Not mounted as routes yet: they arrive in
// Phase 6, behind the admin login from Phase 4.
// Like services/catalog.js: every function takes `db` first, input is already
// validated by the zod schemas, and failures are thrown as HttpError.

// camelCase API field → column. This map is also the whitelist for UPDATE.
const COLUMNS = {
  name: 'name',
  slug: 'slug',
  description: 'description',
  department: 'department',
  categoryId: 'category_id',
  collectionId: 'collection_id',
  priceCents: 'price_cents',
  compareAtCents: 'compare_at_cents',
  material: 'material',
  care: 'care',
  sizeGuide: 'size_guide',
  isNew: 'is_new',
  isFeatured: 'is_featured',
  isActive: 'is_active',
};

const gone = (what) => new HttpError(404, 'not_found', `${what} not found.`);

export const slugify = (text) =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

// Turns database constraint failures into clean HTTP errors.
// Anything else is a real bug and is rethrown untouched.
function guard(fn) {
  try {
    return fn();
  } catch (error) {
    switch (error.code) {
      case 'SQLITE_CONSTRAINT_UNIQUE':
        throw new HttpError(
          409,
          'conflict',
          'That slug or SKU is already in use, or the same color and size was added twice.',
        );
      case 'SQLITE_CONSTRAINT_FOREIGNKEY':
        throw new HttpError(
          422,
          'invalid_reference',
          'A category, collection or color you referenced does not exist.',
        );
      case 'SQLITE_CONSTRAINT_CHECK':
        throw new HttpError(
          422,
          'invalid_value',
          'A value breaks a rule, for example the compare-at price must be higher than the price.',
        );
      default:
        throw error;
    }
  }
}

function checkCategory(db, categoryId, department) {
  const category = db
    .prepare('SELECT department FROM categories WHERE id = ?')
    .get(categoryId);
  if (!category) {
    throw new HttpError(
      422,
      'invalid_reference',
      'That category does not exist.',
      { categoryId: 'Unknown category.' },
    );
  }
  if (category.department !== department) {
    throw new HttpError(
      422,
      'category_mismatch',
      'The category belongs to another department.',
      {
        categoryId: `This category belongs to ${category.department}.`,
      },
    );
  }
}

function requireProduct(db, productId) {
  if (!db.prepare('SELECT 1 FROM products WHERE id = ?').get(productId))
    throw gone('Product');
}

function insertVariant(db, productId, { colorId, size, stock }) {
  const color = db.prepare('SELECT name FROM colors WHERE id = ?').get(colorId);
  if (!color)
    throw new HttpError(
      422,
      'invalid_reference',
      'That color does not exist.',
      { colorId: 'Unknown color.' },
    );

  // shortcut: SKU uses the first 3 letters of the color, so two colors starting alike
  // ("Stone", "Stone Grey") clash with a 409; fix by giving colors a code column.
  const sku = `MER-${String(productId).padStart(3, '0')}-${color.name.slice(0, 3).toUpperCase()}-${size.toUpperCase()}`;
  return Number(
    db
      .prepare(
        'INSERT INTO product_variants (product_id, color_id, size, sku, stock) VALUES (?, ?, ?, ?, ?)',
      )
      .run(productId, colorId, size, sku, stock).lastInsertRowid,
  );
}

/* ---------- products ---------- */

// Creates a product and its variants in one transaction. Returns { id, slug }.
export function createProduct(db, input) {
  return guard(
    db.transaction(() => {
      checkCategory(db, input.categoryId, input.department);

      const slug = input.slug ?? slugify(input.name);
      if (!slug)
        throw new HttpError(
          422,
          'validation_failed',
          'Give the product a slug.',
          { slug: 'A slug is required.' },
        );

      const id = Number(
        db
          .prepare(
            `INSERT INTO products (slug, name, description, department, category_id, collection_id,
                                   price_cents, compare_at_cents, material, care, size_guide,
                                   is_new, is_featured, is_active)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .run(
            slug,
            input.name,
            input.description ?? '',
            input.department,
            input.categoryId,
            input.collectionId ?? null,
            input.priceCents,
            input.compareAtCents ?? null,
            input.material ?? '',
            input.care ?? '',
            input.sizeGuide ?? 'tops',
            Number(input.isNew ?? false),
            Number(input.isFeatured ?? false),
            Number(input.isActive ?? true),
          ).lastInsertRowid,
      );

      for (const variant of input.variants) insertVariant(db, id, variant);
      return { id, slug };
    }),
  );
}

// Partial update. Archive a product with { isActive: false }.
export function updateProduct(db, productId, patch) {
  return guard(
    db.transaction(() => {
      const current = db
        .prepare('SELECT department, category_id FROM products WHERE id = ?')
        .get(productId);
      if (!current) throw gone('Product');

      if (patch.department !== undefined || patch.categoryId !== undefined) {
        checkCategory(
          db,
          patch.categoryId ?? current.category_id,
          patch.department ?? current.department,
        );
      }

      const entries = Object.entries(patch).filter(
        ([key, value]) => key in COLUMNS && value !== undefined,
      );
      if (entries.length === 0) return;
      db.prepare(
        `UPDATE products SET ${entries.map(([key]) => `${COLUMNS[key]} = ?`).join(', ')} WHERE id = ?`,
      ).run(
        ...entries.map(([, value]) =>
          typeof value === 'boolean' ? Number(value) : value,
        ),
        productId,
      );
    }),
  );
}

// Permanent. Variants, images, wishlist rows and cart items go with it; past orders keep their snapshot.
export function deleteProduct(db, productId) {
  if (
    db.prepare('DELETE FROM products WHERE id = ?').run(productId).changes === 0
  )
    throw gone('Product');
}

/* ---------- variants and stock ---------- */

export function addVariant(db, productId, input) {
  return guard(
    db.transaction(() => {
      requireProduct(db, productId);
      return insertVariant(db, productId, input);
    }),
  );
}

export function setStock(db, variantId, stock) {
  if (
    db
      .prepare('UPDATE product_variants SET stock = ? WHERE id = ?')
      .run(stock, variantId).changes === 0
  ) {
    throw gone('Variant');
  }
}

export function deleteVariant(db, variantId) {
  if (
    db.prepare('DELETE FROM product_variants WHERE id = ?').run(variantId)
      .changes === 0
  )
    throw gone('Variant');
}

/* ---------- images ---------- */

// Appends to the end of the gallery. Returns the new image id.
// shortcut: no reordering; delete and re-add to change the order.
export function addImage(db, productId, { url, alt, colorId }) {
  return guard(
    db.transaction(() => {
      requireProduct(db, productId);
      const { next } = db
        .prepare(
          'SELECT COALESCE(MAX(sort_order), -1) + 1 AS next FROM product_images WHERE product_id = ?',
        )
        .get(productId);
      return Number(
        db
          .prepare(
            'INSERT INTO product_images (product_id, color_id, url, alt, sort_order) VALUES (?, ?, ?, ?, ?)',
          )
          .run(productId, colorId, url, alt, next).lastInsertRowid,
      );
    }),
  );
}

export function deleteImage(db, imageId) {
  if (
    db.prepare('DELETE FROM product_images WHERE id = ?').run(imageId)
      .changes === 0
  )
    throw gone('Image');
}
