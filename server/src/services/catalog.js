// All catalog SQL lives here. Every function takes `db` first, so routes pass
// the shared connection and tests pass an in-memory one.
// User input only ever reaches SQL as bound parameters.

export const PAGE_SIZE = 12;

const FROM = 'FROM products p JOIN categories c ON c.id = p.category_id';

// Sort comes from this fixed table (the key is a validated enum), never from user text.
const ORDER = {
  featured: 'p.id ASC',
  newest: 'p.is_new DESC, p.id DESC',
  'price-asc': 'p.price_cents ASC, p.id ASC',
  'price-desc': 'p.price_cents DESC, p.id ASC',
};

const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL'];
const sizeRank = (size) => {
  const index = SIZE_ORDER.indexOf(size);
  return index === -1 ? SIZE_ORDER.length : index;
};
const bySize = (a, b) => sizeRank(a) - sizeRank(b);

const marks = (list) => list.map(() => '?').join(', ');

function groupBy(rows, key) {
  const map = new Map();
  for (const row of rows) {
    if (!map.has(row[key])) map.set(row[key], []);
    map.get(row[key]).push(row);
  }
  return map;
}

/* ---------- WHERE building ---------- */

// "Scope" = which products we are looking at: department, new arrivals, search words.
function scope(f) {
  const where = ['p.is_active = 1'];
  const params = [];
  if (f.department) {
    where.push('p.department = ?');
    params.push(f.department);
  }
  if (f.isNew) where.push('p.is_new = 1');
  for (const word of f.q.split(/\s+/).filter(Boolean)) {
    // Escape LIKE wildcards so a search for "_" or "%" is taken literally.
    where.push(
      "(p.name || ' ' || c.name || ' ' || p.material) LIKE ? ESCAPE '\\'",
    );
    params.push(`%${word.replace(/[\\%_]/g, '\\$&')}%`);
  }
  return { where, params };
}

// "Narrow" = the sidebar filters applied on top of the scope.
function narrow(f) {
  const where = [];
  const params = [];
  if (f.category.length) {
    where.push(`c.name IN (${marks(f.category)})`);
    params.push(...f.category);
  }
  if (f.size.length || f.color.length) {
    // One variant must satisfy size AND color together, and be in stock.
    const cond = ['v.product_id = p.id', 'v.stock > 0'];
    if (f.size.length) {
      cond.push(`v.size IN (${marks(f.size)})`);
      params.push(...f.size);
    }
    if (f.color.length) {
      cond.push(`col.name IN (${marks(f.color)})`);
      params.push(...f.color);
    }
    where.push(
      `EXISTS (SELECT 1 FROM product_variants v JOIN colors col ON col.id = v.color_id WHERE ${cond.join(' AND ')})`,
    );
  }
  if (f.minPrice != null) {
    where.push('p.price_cents >= ?');
    params.push(f.minPrice);
  }
  if (f.maxPrice != null) {
    where.push('p.price_cents < ?');
    params.push(f.maxPrice);
  }
  return { where, params };
}

/* ---------- rows → API objects ---------- */

// Adds colors, sizes and images (2 queries for the whole page, not 2 per product).
// Adds colors, sizes, variants and images (2 queries for the whole page, not 2 per product).
// shortcut: every product carries its variants (~10 rows each); trim if pages get large.
export function toProducts(db, rows, withVariants = false) {
  if (rows.length === 0) return [];
  const ids = rows.map((row) => row.id);

  const variants = groupBy(
    db
      .prepare(
        `SELECT v.id, v.product_id, v.size, v.stock, col.name AS color, col.hex
         FROM product_variants v JOIN colors col ON col.id = v.color_id
         WHERE v.product_id IN (${marks(ids)}) ORDER BY v.id`,
      )
      .all(...ids),
    'product_id',
  );
  const images = groupBy(
    db
      .prepare(
        `SELECT product_id, url FROM product_images
         WHERE product_id IN (${marks(ids)}) ORDER BY sort_order, id`,
      )
      .all(...ids),
    'product_id',
  );

  return rows.map((row) => {
    const mine = variants.get(row.id) ?? [];
    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      description: row.description,
      department: row.department,
      category: row.category_name,
      priceCents: row.price_cents,
      compareAtCents: row.compare_at_cents,
      isNew: row.is_new === 1,
      material: row.material,
      care: row.care,
      sizes: [...new Set(mine.map((v) => v.size))].sort(bySize),
      colors: [
        ...new Map(
          mine.map((v) => [v.color, { name: v.color, hex: v.hex }]),
        ).values(),
      ],
      images: (images.get(row.id) ?? []).map((image) => image.url),
      variants: mine.map(({ id, color, size, stock }) => ({
        id,
        color,
        size,
        stock,
      })),
    };
  });
}

/* ---------- public functions ---------- */

export function listProducts(db, f) {
  const s = scope(f);
  const n = narrow(f);
  const where = [...s.where, ...n.where].join(' AND ');
  const params = [...s.params, ...n.params];

  const total = db
    .prepare(`SELECT COUNT(*) AS n ${FROM} WHERE ${where}`)
    .get(...params).n;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(f.page, pageCount);

  const rows = db
    .prepare(
      `SELECT p.*, c.name AS category_name ${FROM} WHERE ${where}
       ORDER BY ${ORDER[f.sort]} LIMIT ? OFFSET ?`,
    )
    .all(...params, PAGE_SIZE, (page - 1) * PAGE_SIZE);

  // Facets use the scope only, ignoring the sidebar filters on purpose,
  // so options do not vanish as you click.
  const sw = s.where.join(' AND ');
  const inStock = `FROM product_variants v
    JOIN colors col ON col.id = v.color_id
    JOIN products p ON p.id = v.product_id
    JOIN categories c ON c.id = p.category_id
    WHERE ${sw} AND v.stock > 0`;

  const facets = {
    categories: db
      .prepare(
        `SELECT c.name ${FROM} WHERE ${sw} GROUP BY c.name ORDER BY MIN(c.sort_order)`,
      )
      .all(...s.params)
      .map((row) => row.name),
    sizes: db
      .prepare(`SELECT DISTINCT v.size ${inStock}`)
      .all(...s.params)
      .map((row) => row.size)
      .sort(bySize),
    colors: db
      .prepare(
        `SELECT col.name, col.hex ${inStock} GROUP BY col.id ORDER BY col.id`,
      )
      .all(...s.params),
  };

  return {
    items: toProducts(db, rows),
    page,
    pageSize: PAGE_SIZE,
    total,
    pageCount,
    facets,
  };
}

// One product with all variants (and stock) plus related products, or null.
export function getProduct(db, slug) {
  const row = db
    .prepare(
      `SELECT p.*, c.name AS category_name ${FROM} WHERE p.slug = ? AND p.is_active = 1`,
    )
    .get(slug);
  if (!row) return null;

  // Same department ranks highest, then same category, then by id.
  const related = db
    .prepare(
      `SELECT p.*, c.name AS category_name ${FROM}
       WHERE p.is_active = 1 AND p.id <> ?
       ORDER BY (p.department = ?) * 2 + (p.category_id = ?) DESC, p.id
       LIMIT 4`,
    )
    .all(row.id, row.department, row.category_id);

  return { ...toProducts(db, [row])[0], related: toProducts(db, related) };
}

export function listCategories(db) {
  return db
    .prepare(
      'SELECT id, department, name, slug FROM categories ORDER BY department DESC, sort_order',
    )
    .all();
}

const collectionOf = (row) => ({
  slug: row.slug,
  name: row.name,
  tagline: row.tagline,
  description: row.description,
  imageUrl: row.image_url,
});

export function listCollections(db) {
  return db
    .prepare('SELECT * FROM collections ORDER BY sort_order')
    .all()
    .map(collectionOf);
}

export function getCollection(db, slug) {
  const row = db.prepare('SELECT * FROM collections WHERE slug = ?').get(slug);
  if (!row) return null;

  const products = db
    .prepare(
      `SELECT p.*, c.name AS category_name ${FROM}
       WHERE p.collection_id = ? AND p.is_active = 1 ORDER BY p.id`,
    )
    .all(row.id);

  return { ...collectionOf(row), products: toProducts(db, products) };
}

// Everything the homepage needs in one request.
export function getHome(db) {
  const bestSellers = db
    .prepare(
      `SELECT p.*, c.name AS category_name ${FROM}
       WHERE p.is_featured = 1 AND p.is_active = 1 ORDER BY p.id LIMIT 4`,
    )
    .all();

  return {
    collections: listCollections(db),
    bestSellers: toProducts(db, bestSellers),
  };
}
