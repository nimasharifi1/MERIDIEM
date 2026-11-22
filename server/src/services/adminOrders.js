import { HttpError } from '../utils/httpError.js';
import { like } from './adminCatalog.js';

/*
  Which status an order may move to. The server enforces this; the admin page only
  shows these as buttons. "pending" is set by checkout alone: an admin can only cancel
  one that got stuck (for example the server stopped mid-payment).
*/
export const TRANSITIONS = {
  pending: ['cancelled'],
  paid: ['processing', 'shipped', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered', 'refunded'],
  delivered: ['refunded'],
  cancelled: [],
  refunded: [],
};

const ORDER = {
  newest: 'o.created_at DESC, o.id DESC',
  oldest: 'o.created_at, o.id',
  total_desc: 'o.total_cents DESC, o.id',
  total_asc: 'o.total_cents, o.id',
};

export function listAdminOrders(db, f) {
  const where = [];
  const params = [];
  if (f.q) {
    where.push(
      "(o.order_number LIKE ? ESCAPE '\\' OR o.email LIKE ? ESCAPE '\\')",
    );
    const term = like(f.q);
    params.push(term, term);
  }
  if (f.status) {
    where.push('o.status = ?');
    params.push(f.status);
  }
  if (f.payment) {
    where.push('o.payment_status = ?');
    params.push(f.payment);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const total = db
    .prepare(`SELECT COUNT(*) AS n FROM orders o ${clause}`)
    .get(...params).n;
  const pageCount = Math.max(1, Math.ceil(total / f.pageSize));
  const page = Math.min(f.page, pageCount);

  const items = db
    .prepare(
      `SELECT o.order_number AS orderNumber, o.email, o.status, o.payment_status AS paymentStatus,
              o.total_cents AS totalCents, o.created_at AS createdAt,
              (SELECT COALESCE(SUM(quantity), 0) FROM order_items WHERE order_id = o.id) AS itemCount
       FROM orders o ${clause}
       ORDER BY ${ORDER[f.sort]}
       LIMIT ? OFFSET ?`,
    )
    .all(...params, f.pageSize, (page - 1) * f.pageSize);

  return { items, total, page, pageCount, pageSize: f.pageSize };
}

// Everything the admin sees of one order (more than the customer does: the account and the payment records).
export function getOrder(db, orderNumber) {
  const row = db
    .prepare('SELECT * FROM orders WHERE order_number = ?')
    .get(orderNumber);
  if (!row) throw new HttpError(404, 'not_found', 'Order not found.');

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

  const payments = db
    .prepare(
      `SELECT provider, provider_ref AS providerRef, status, amount_cents AS amountCents, created_at AS createdAt
       FROM payments WHERE order_id = ? ORDER BY id`,
    )
    .all(row.id);

  const customer = row.user_id
    ? (db
        .prepare('SELECT id, name, email FROM users WHERE id = ?')
        .get(row.user_id) ?? null)
    : null;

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
    customer,
    items,
    payments,
    nextStatuses: TRANSITIONS[row.status],
  };
}

/*
  Moves an order to a new status, in one transaction.
   - cancelled: items go back into stock, the discount code's use is given back, and the
     payment is marked refunded (if it was paid) or failed (if it never completed).
   - refunded: the payment is marked refunded. Stock is not touched: returned goods need
     checking first, so adjust stock on the product page.
  shortcut: "refunded" only changes our records. With a real payment provider this must
  call the provider's refund API first, and only mark the order when that succeeds.
*/
export function setOrderStatus(db, orderNumber, next) {
  db.transaction(() => {
    const order = db
      .prepare(
        'SELECT id, status, payment_status AS paymentStatus, discount_code AS discountCode FROM orders WHERE order_number = ?',
      )
      .get(orderNumber);
    if (!order) throw new HttpError(404, 'not_found', 'Order not found.');

    if (!TRANSITIONS[order.status].includes(next)) {
      throw new HttpError(
        409,
        'invalid_transition',
        `An order that is ${order.status} cannot become ${next}.`,
      );
    }

    let paymentStatus = order.paymentStatus;
    let paymentRows = null;

    if (next === 'cancelled') {
      const giveBack = db.prepare(
        'UPDATE product_variants SET stock = stock + ? WHERE id = ?',
      );
      const items = db
        .prepare(
          'SELECT variant_id AS variantId, quantity FROM order_items WHERE order_id = ?',
        )
        .all(order.id);
      for (const item of items) {
        if (item.variantId != null) giveBack.run(item.quantity, item.variantId); // a deleted variant has nothing to restock
      }
      if (order.discountCode) {
        db.prepare(
          'UPDATE discount_codes SET used_count = MAX(used_count - 1, 0) WHERE code = ?',
        ).run(order.discountCode);
      }
      const wasPaid = order.paymentStatus === 'paid';
      paymentStatus = wasPaid ? 'refunded' : 'failed';
      paymentRows = wasPaid ? 'refunded' : 'failed';
    }

    if (next === 'refunded') {
      paymentStatus = 'refunded';
      paymentRows = 'refunded';
    }

    if (paymentRows)
      db.prepare('UPDATE payments SET status = ? WHERE order_id = ?').run(
        paymentRows,
        order.id,
      );
    db.prepare(
      'UPDATE orders SET status = ?, payment_status = ? WHERE id = ?',
    ).run(next, paymentStatus, order.id);
  })();

  return getOrder(db, orderNumber);
}
