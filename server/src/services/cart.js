import { createHash, randomBytes } from 'node:crypto';

import { HttpError } from '../utils/httpError.js';
import { validateDiscount } from './discounts.js';
import { cheapestMethod, shippingFor } from './delivery.js';

export const CART_COOKIE = 'meridiem_cart';
export const CART_DAYS = 30;
export const MAX_LINE_QTY = 10;

// Like sessions: the browser holds the token, the database holds only its hash.
const hash = (token) => createHash('sha256').update(token).digest('hex');
export const newGuestToken = () => randomBytes(24).toString('base64url');

/* ---------- finding and creating the cart ----------
   owner is { userId } for a signed-in user, or { guestToken } for a guest. */

export function findCartId(db, { userId, guestToken }) {
  let row;
  if (userId)
    row = db.prepare('SELECT id FROM carts WHERE user_id = ?').get(userId);
  else if (guestToken)
    row = db
      .prepare('SELECT id FROM carts WHERE guest_token = ?')
      .get(hash(guestToken));
  return row?.id ?? null;
}

export function createCart(db, { userId, guestToken }) {
  const result = db
    .prepare('INSERT INTO carts (user_id, guest_token) VALUES (?, ?)')
    .run(userId ?? null, userId ? null : hash(guestToken));
  return Number(result.lastInsertRowid);
}

const touch = (db, cartId) =>
  db
    .prepare(
      `UPDATE carts SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?`,
    )
    .run(cartId);
// shortcut: abandoned guest carts are never deleted; add a cleanup on updated_at when the table grows.

/* ---------- reading: the priced cart the frontend shows ---------- */

export function readCart(db, cartId) {
  const rows = cartId
    ? db
        .prepare(
          `SELECT ci.variant_id AS variantId, ci.quantity, v.size, v.stock,
                  p.id AS productId, p.slug, p.name, p.price_cents AS priceCents, p.is_active AS isActive,
                  c.name AS color, c.hex AS colorHex,
                  (SELECT url FROM product_images i WHERE i.product_id = p.id
                   ORDER BY (i.color_id IS v.color_id) DESC, i.sort_order, i.id LIMIT 1) AS image
           FROM cart_items ci
           JOIN product_variants v ON v.id = ci.variant_id
           JOIN products p ON p.id = v.product_id
           JOIN colors c ON c.id = v.color_id
           WHERE ci.cart_id = ?
           ORDER BY ci.id`,
        )
        .all(cartId)
    : [];

  const items = rows.map((r) => {
    const available = r.isActive ? r.stock : 0;
    return {
      variantId: r.variantId,
      productId: r.productId,
      slug: r.slug,
      name: r.name,
      color: r.color,
      colorHex: r.colorHex,
      size: r.size,
      image: r.image, // null until product photos exist
      unitPriceCents: r.priceCents,
      quantity: r.quantity,
      lineTotalCents: r.priceCents * r.quantity,
      available,
      issue:
        available === 0
          ? 'unavailable'
          : r.quantity > available
            ? 'low_stock'
            : null,
    };
  });

  const subtotalCents = items.reduce((sum, i) => sum + i.lineTotalCents, 0);
  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);

  // A code that stopped being valid is reported, not thrown: the bag still loads.
  let discount = null;
  let discountWarning = null;
  const stored = cartId
    ? db
        .prepare('SELECT discount_code AS code FROM carts WHERE id = ?')
        .get(cartId)?.code
    : null;
  if (stored) {
    try {
      discount = validateDiscount(db, stored, subtotalCents);
    } catch (error) {
      if (!(error instanceof HttpError)) throw error;
      discountWarning = error.message;
    }
  }

  const merchandiseCents = subtotalCents - (discount?.amountCents ?? 0);
  const method = cheapestMethod(db);
  const shippingCents = items.length
    ? shippingFor(method, merchandiseCents)
    : 0;
  const freeShippingRemainingCents =
    method?.free_over_cents != null && shippingCents > 0
      ? method.free_over_cents - merchandiseCents
      : null;

  return {
    items,
    itemCount,
    subtotalCents,
    discount,
    discountWarning,
    shippingCents,
    freeShippingRemainingCents,
    totalCents: merchandiseCents + shippingCents,
    canCheckout: items.length > 0 && items.every((i) => !i.issue),
  };
}

/* ---------- changing ---------- */

function variantFor(db, variantId) {
  const variant = db
    .prepare(
      `SELECT v.id, v.stock FROM product_variants v
       JOIN products p ON p.id = v.product_id
       WHERE v.id = ? AND p.is_active = 1`,
    )
    .get(variantId);
  if (!variant)
    throw new HttpError(
      404,
      'not_found',
      'This product is no longer available.',
    );
  return variant;
}

function checkQuantity(stock, quantity) {
  if (stock === 0)
    throw new HttpError(422, 'out_of_stock', 'This size is sold out.');
  if (quantity > stock)
    throw new HttpError(
      422,
      'quantity_limit',
      `Only ${stock} left in this size.`,
    );
  if (quantity > MAX_LINE_QTY) {
    throw new HttpError(
      422,
      'quantity_limit',
      `You can order up to ${MAX_LINE_QTY} of each item.`,
    );
  }
}

// Adds to what is already in the bag (adding the same size twice makes one line).
export function addItem(db, cartId, variantId, quantity) {
  db.transaction(() => {
    const { stock } = variantFor(db, variantId);
    const have =
      db
        .prepare(
          'SELECT quantity FROM cart_items WHERE cart_id = ? AND variant_id = ?',
        )
        .get(cartId, variantId)?.quantity ?? 0;
    checkQuantity(stock, have + quantity);

    db.prepare(
      `INSERT INTO cart_items (cart_id, variant_id, quantity) VALUES (?, ?, ?)
       ON CONFLICT (cart_id, variant_id) DO UPDATE SET quantity = excluded.quantity`,
    ).run(cartId, variantId, have + quantity);
    touch(db, cartId);
  })();
}

// Sets the quantity of a line that is already in the bag. cartId may be null (no cart yet).
export function setQuantity(db, cartId, variantId, quantity) {
  db.transaction(() => {
    const line =
      cartId &&
      db
        .prepare(
          'SELECT 1 FROM cart_items WHERE cart_id = ? AND variant_id = ?',
        )
        .get(cartId, variantId);
    if (!line)
      throw new HttpError(404, 'not_found', 'That item is not in your bag.');

    checkQuantity(variantFor(db, variantId).stock, quantity);
    db.prepare(
      'UPDATE cart_items SET quantity = ? WHERE cart_id = ? AND variant_id = ?',
    ).run(quantity, cartId, variantId);
    touch(db, cartId);
  })();
}

// Removing something that is not there is fine (the result is the same).
export function removeItem(db, cartId, variantId) {
  if (!cartId) return;
  db.prepare('DELETE FROM cart_items WHERE cart_id = ? AND variant_id = ?').run(
    cartId,
    variantId,
  );
  touch(db, cartId);
}

export function applyDiscount(db, cartId, code) {
  const { subtotalCents } = readCart(db, cartId);
  if (subtotalCents === 0) {
    const message = 'Add something to your bag first.';
    throw new HttpError(422, 'empty_cart', message, { code: message });
  }
  const valid = validateDiscount(db, code, subtotalCents); // throws a readable 422
  db.prepare('UPDATE carts SET discount_code = ? WHERE id = ?').run(
    valid.code,
    cartId,
  );
}

export function removeDiscount(db, cartId) {
  if (cartId)
    db.prepare('UPDATE carts SET discount_code = NULL WHERE id = ?').run(
      cartId,
    );
}

/* ---------- signing in ---------- */

// Moves a guest's items into the user's cart. Quantities add up, capped at stock and
// MAX_LINE_QTY; sold-out items are dropped. The guest cart is deleted afterwards.
export function mergeGuestCart(db, userId, guestToken) {
  db.transaction(() => {
    const guestCartId = findCartId(db, { guestToken });
    if (!guestCartId) return;

    const userCartId = findCartId(db, { userId }) ?? createCart(db, { userId });
    const guestItems = db
      .prepare(
        `SELECT ci.variant_id AS variantId, ci.quantity, v.stock
         FROM cart_items ci JOIN product_variants v ON v.id = ci.variant_id
         WHERE ci.cart_id = ?`,
      )
      .all(guestCartId);

    const have = db.prepare(
      'SELECT quantity FROM cart_items WHERE cart_id = ? AND variant_id = ?',
    );
    const save = db.prepare(
      `INSERT INTO cart_items (cart_id, variant_id, quantity) VALUES (?, ?, ?)
       ON CONFLICT (cart_id, variant_id) DO UPDATE SET quantity = excluded.quantity`,
    );
    for (const item of guestItems) {
      const limit = Math.min(item.stock, MAX_LINE_QTY);
      if (limit < 1) continue;
      const existing = have.get(userCartId, item.variantId)?.quantity ?? 0;
      save.run(
        userCartId,
        item.variantId,
        Math.min(existing + item.quantity, limit),
      );
    }

    // Keep the user's own code if they have one, otherwise take the guest's.
    db.prepare(
      'UPDATE carts SET discount_code = COALESCE(discount_code, (SELECT discount_code FROM carts WHERE id = ?)) WHERE id = ?',
    ).run(guestCartId, userCartId);

    db.prepare('DELETE FROM carts WHERE id = ?').run(guestCartId); // cart_items go with it (ON DELETE CASCADE)
  })();
}
