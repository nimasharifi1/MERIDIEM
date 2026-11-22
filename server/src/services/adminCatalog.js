import { HttpError } from '../utils/httpError.js';

// A variant with 1 to LOW_STOCK units left counts as "low"; 0 is "out".
export const LOW_STOCK = 5;

// Makes "%" and "_" in a search mean themselves instead of acting as wildcards.
export const like = (text) => `%${text.replace(/[\\%_]/g, '\\$&')}%`;

// Written out in full: a sort name from the request picks one of these, it is never pasted into SQL.
const ORDER = {
  newest: 'p.created_at DESC, p.id DESC',
  name: 'p.name COLLATE NOCASE, p.id',
  price_asc: 'p.price_cents, p.id',
  price_desc: 'p.price_cents DESC, p.id',
  stock_asc: 'stockTotal, p.id',
};

const FROM = 'FROM products p JOIN categories c ON c.id = p.category_id';

/*
  The admin product table. Unlike the public shop it includes archived products.
  `f` is already validated (schemas/adminList.js).
*/
export function listProducts(db, f) {
  const where = [];
  const params = [];

  if (f.q) {
    where.push(
      `(p.name LIKE ? ESCAPE '\\' OR p.slug LIKE ? ESCAPE '\\'
        OR EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id AND v.sku LIKE ? ESCAPE '\\'))`,
    );
    const term = like(f.q);
    params.push(term, term, term);
  }
  if (f.department) {
    where.push('p.department = ?');
    params.push(f.department);
  }
  if (f.categoryId) {
    where.push('p.category_id = ?');
    params.push(f.categoryId);
  }
  if (f.status !== 'all') {
    where.push('p.is_active = ?');
    params.push(f.status === 'active' ? 1 : 0);
  }
  if (f.stock === 'low') {
    where.push(
      'EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id AND v.stock > 0 AND v.stock <= ?)',
    );
    params.push(LOW_STOCK);
  }
  if (f.stock === 'out') {
    where.push(
      'NOT EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id AND v.stock > 0)',
    );
  }

  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const total = db
    .prepare(`SELECT COUNT(*) AS n ${FROM} ${clause}`)
    .get(...params).n;
  const pageCount = Math.max(1, Math.ceil(total / f.pageSize));
  const page = Math.min(f.page, pageCount); // a page that is too high shows the last one

  // The first "?" belongs to the select list (LOW_STOCK), so it comes before the WHERE values.
  const items = db
    .prepare(
      `SELECT p.id, p.slug, p.name, p.department, c.name AS category,
              p.price_cents AS priceCents, p.compare_at_cents AS compareAtCents,
              p.is_active AS isActive, p.is_new AS isNew, p.is_featured AS isFeatured, p.created_at AS createdAt,
              COALESCE((SELECT SUM(v.stock) FROM product_variants v WHERE v.product_id = p.id), 0) AS stockTotal,
              (SELECT COUNT(*) FROM product_variants v WHERE v.product_id = p.id) AS variantCount,
              (SELECT COUNT(*) FROM product_variants v WHERE v.product_id = p.id AND v.stock > 0 AND v.stock <= ?) AS lowStockVariants,
              (SELECT i.url FROM product_images i WHERE i.product_id = p.id ORDER BY i.sort_order, i.id LIMIT 1) AS image
       ${FROM} ${clause}
       ORDER BY ${ORDER[f.sort]}
       LIMIT ? OFFSET ?`,
    )
    .all(LOW_STOCK, ...params, f.pageSize, (page - 1) * f.pageSize)
    .map((row) => ({
      ...row,
      isActive: row.isActive === 1,
      isNew: row.isNew === 1,
      isFeatured: row.isFeatured === 1,
    }));

  return { items, total, page, pageCount, pageSize: f.pageSize };
}

// Everything the edit form needs: all fields, every variant with its id, SKU and stock, and the images.
export function getProduct(db, id) {
  const row = db
    .prepare(
      `SELECT p.*, c.name AS category_name FROM products p
       JOIN categories c ON c.id = p.category_id WHERE p.id = ?`,
    )
    .get(id);
  if (!row) throw new HttpError(404, 'not_found', 'Product not found.');

  const variants = db
    .prepare(
      `SELECT v.id, v.color_id AS colorId, col.name AS color, col.hex AS colorHex, v.size, v.sku, v.stock
       FROM product_variants v JOIN colors col ON col.id = v.color_id
       WHERE v.product_id = ? ORDER BY v.id`,
    )
    .all(id);

  const images = db
    .prepare(
      'SELECT id, url, alt, color_id AS colorId, sort_order AS sortOrder FROM product_images WHERE product_id = ? ORDER BY sort_order, id',
    )
    .all(id);

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    department: row.department,
    categoryId: row.category_id,
    category: row.category_name,
    collectionId: row.collection_id,
    priceCents: row.price_cents,
    compareAtCents: row.compare_at_cents,
    material: row.material,
    care: row.care,
    sizeGuide: row.size_guide,
    isNew: row.is_new === 1,
    isFeatured: row.is_featured === 1,
    isActive: row.is_active === 1,
    createdAt: row.created_at,
    variants,
    images,
  };
}

// The choices the product form and the list filters offer.
export function lookups(db) {
  return {
    categories: db
      .prepare(
        'SELECT id, department, name, slug FROM categories ORDER BY department, sort_order, id',
      )
      .all(),
    collections: db
      .prepare('SELECT id, slug, name FROM collections ORDER BY id')
      .all(),
    colors: db.prepare('SELECT id, name, hex FROM colors ORDER BY id').all(),
  };
}
