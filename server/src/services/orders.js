import { createHash, timingSafeEqual } from 'node:crypto';

// Only the hash of an order's access token is stored (like session tokens).
export const hashToken = (token) =>
  createHash('sha256').update(token).digest('hex');

function safeEqual(a, b) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

// What the API shows of an order. No user id and no token hash, ever.
function view(db, row) {
  const items = db
    .prepare(
      `SELECT product_name AS productName, sku, size, color_name AS color,
              unit_price_cents AS unitPriceCents, quantity
       FROM order_items WHERE order_id = ? ORDER BY id`,
    )
    .all(row.id)
    .map((item) => ({
      ...item,
      lineTotalCents: item.unitPriceCents * item.quantity,
    }));

  return {
    orderNumber: row.order_number,
    status: row.status,
    paymentStatus: row.payment_status,
    email: row.email,
    createdAt: row.created_at,
    shippingAddress: JSON.parse(row.shipping_address),
    deliveryMethod: row.delivery_method_name,
    subtotalCents: row.subtotal_cents,
    discountCents: row.discount_cents,
    discountCode: row.discount_code,
    shippingCents: row.shipping_cents,
    totalCents: row.total_cents,
    items,
  };
}

/*
  The order, if this visitor may see it: the signed-in owner, or whoever holds the
  order's token (guest checkout). Anyone else gets null, which the route turns into
  a 404, so order numbers cannot be probed.
*/
export function getOrderFor(db, orderNumber, { userId, token }) {
  const row = db
    .prepare('SELECT * FROM orders WHERE order_number = ?')
    .get(orderNumber);
  if (!row) return null;

  const isOwner = userId != null && row.user_id === userId;
  const hasToken =
    typeof token === 'string' &&
    token !== '' &&
    row.access_token_hash != null &&
    safeEqual(hashToken(token), row.access_token_hash);

  return isOwner || hasToken ? view(db, row) : null;
}

export function listOrders(db, userId) {
  return db
    .prepare(
      `SELECT o.order_number AS orderNumber, o.status, o.payment_status AS paymentStatus,
              o.created_at AS createdAt, o.total_cents AS totalCents,
              (SELECT COALESCE(SUM(quantity), 0) FROM order_items WHERE order_id = o.id) AS itemCount
       FROM orders o WHERE o.user_id = ?
       ORDER BY o.created_at DESC, o.id DESC`,
    )
    .all(userId);
}
