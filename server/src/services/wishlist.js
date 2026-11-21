import { HttpError } from '../utils/httpError.js';
import { toProducts } from './catalog.js';

// Inactive products stay in the table (they come back if re-activated) but are not shown.
const ACTIVE_FIRST =
  'w.user_id = ? AND p.is_active = 1 ORDER BY w.created_at DESC';

// Just the ids, newest first: what every heart in the storefront needs.
export function wishlistIds(db, userId) {
  return db
    .prepare(
      `SELECT p.id FROM wishlist_items w JOIN products p ON p.id = w.product_id WHERE ${ACTIVE_FIRST}`,
    )
    .all(userId)
    .map((row) => row.id);
}

// Full products, in the same shape as the shop (variants included, so quick view works).
export function wishlistProducts(db, userId) {
  const rows = db
    .prepare(
      `SELECT p.*, c.name AS category_name
       FROM wishlist_items w
       JOIN products p ON p.id = w.product_id
       JOIN categories c ON c.id = p.category_id
       WHERE ${ACTIVE_FIRST}`,
    )
    .all(userId);
  return toProducts(db, rows, true);
}

// Saving twice is fine (INSERT OR IGNORE), so a double click cannot fail.
export function addToWishlist(db, userId, productId) {
  const product = db
    .prepare('SELECT 1 FROM products WHERE id = ? AND is_active = 1')
    .get(productId);
  if (!product)
    throw new HttpError(
      404,
      'not_found',
      'This product is no longer available.',
    );
  db.prepare(
    'INSERT OR IGNORE INTO wishlist_items (user_id, product_id) VALUES (?, ?)',
  ).run(userId, productId);
}

export function removeFromWishlist(db, userId, productId) {
  db.prepare(
    'DELETE FROM wishlist_items WHERE user_id = ? AND product_id = ?',
  ).run(userId, productId);
}
