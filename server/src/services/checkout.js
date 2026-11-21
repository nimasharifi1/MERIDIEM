import { randomBytes } from 'node:crypto';

import { HttpError } from '../utils/httpError.js';
import { MAX_LINE_QTY, readCart } from './cart.js';
import { shippingFor } from './delivery.js';
import { getOrderFor, hashToken } from './orders.js';

// No I, O, 0 or 1, so a number read out over the phone is not misheard.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newOrderNumber = () =>
  'MER-' +
  Array.from(randomBytes(8), (b) => ALPHABET[b % ALPHABET.length]).join('');

const METHODS = `SELECT id, name, price_cents, free_over_cents, est_days_min AS estDaysMin, est_days_max AS estDaysMax
                 FROM delivery_methods WHERE is_active = 1`;

/* ---------- what the checkout page needs ---------- */

// The bag, plus every delivery method with its shipping cost and the order total
// for this bag. The page shows these numbers; it never calculates prices itself.
export function checkoutOptions(db, cartId, provider) {
  const cart = readCart(db, cartId);
  const merchandiseCents =
    cart.subtotalCents - (cart.discount?.amountCents ?? 0);

  const methods = db
    .prepare(`${METHODS} ORDER BY price_cents, id`)
    .all()
    .map((method) => {
      const shippingCents = cart.items.length
        ? shippingFor(method, merchandiseCents)
        : 0;
      return {
        id: method.id,
        name: method.name,
        estDaysMin: method.estDaysMin,
        estDaysMax: method.estDaysMax,
        shippingCents,
        totalCents: merchandiseCents + shippingCents,
      };
    });

  return {
    cart,
    methods,
    payment: provider
      ? { name: provider.name, isSimulation: provider.isSimulation }
      : null,
  };
}

/* ---------- placing an order ---------- */

/*
  Step 1, in ONE transaction: check everything again, take the stock, write the order
  (a snapshot of names and prices), a pending payment, and empty the bag.
  If anything throws, the whole transaction is undone and nothing changed.

  The bag is emptied here, not after payment, so a double-clicked "Place order"
  finds an empty bag the second time instead of creating a second order.
*/
function reserve(db, { cartId, userId, input, method, token, provider }) {
  return db.transaction(() => {
    const cart = readCart(db, cartId);
    if (cart.items.length === 0)
      throw new HttpError(422, 'empty_cart', 'Your bag is empty.');
    if (!cart.canCheckout) {
      throw new HttpError(
        422,
        'cart_changed',
        'Some items in your bag are no longer available in the quantity you chose. Please review your bag.',
      );
    }
    if (cart.discountWarning)
      throw new HttpError(
        422,
        'invalid_discount',
        `${cart.discountWarning} Please review your bag.`,
      );

    const discountCents = cart.discount?.amountCents ?? 0;
    const merchandiseCents = cart.subtotalCents - discountCents;
    const shippingCents = shippingFor(method, merchandiseCents);
    const totalCents = merchandiseCents + shippingCents;
    const code = cart.discount?.code ?? null;

    // Counted now, with a guard, so a code with limited uses cannot be over-used.
    if (code) {
      const used = db
        .prepare(
          'UPDATE discount_codes SET used_count = used_count + 1 WHERE code = ? AND (max_uses IS NULL OR used_count < max_uses)',
        )
        .run(code);
      if (used.changes !== 1)
        throw new HttpError(
          422,
          'invalid_discount',
          'This code has been fully redeemed. Please review your bag.',
        );
    }

    const address = JSON.stringify({
      fullName: input.fullName,
      line1: input.line1,
      line2: input.line2,
      city: input.city,
      region: input.region,
      postalCode: input.postalCode,
      country: input.country,
      phone: input.phone,
    });

    const insertOrder = db.prepare(
      `INSERT INTO orders (order_number, user_id, email, shipping_address, delivery_method_name,
                           subtotal_cents, shipping_cents, discount_cents, total_cents, discount_code, access_token_hash)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    let orderNumber;
    let orderId;
    for (let attempt = 0; ; attempt++) {
      orderNumber = newOrderNumber();
      try {
        const result = insertOrder.run(
          orderNumber,
          userId,
          input.email,
          address,
          method.name,
          cart.subtotalCents,
          shippingCents,
          discountCents,
          totalCents,
          code,
          hashToken(token),
        );
        orderId = Number(result.lastInsertRowid);
        break;
      } catch (error) {
        // A random number collided with an existing one (very unlikely): draw another.
        if (attempt >= 4 || error.code !== 'SQLITE_CONSTRAINT_UNIQUE')
          throw error;
      }
    }

    const skuOf = db.prepare('SELECT sku FROM product_variants WHERE id = ?');
    const insertItem = db.prepare(
      `INSERT INTO order_items (order_id, variant_id, product_name, sku, size, color_name, unit_price_cents, quantity)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    // "AND stock >= ?" makes taking stock safe even if two buyers want the last item.
    const take = db.prepare(
      'UPDATE product_variants SET stock = stock - ? WHERE id = ? AND stock >= ?',
    );
    for (const line of cart.items) {
      if (
        take.run(line.quantity, line.variantId, line.quantity).changes !== 1
      ) {
        throw new HttpError(
          422,
          'cart_changed',
          `${line.name} (${line.size}) just sold out. Please review your bag.`,
        );
      }
      insertItem.run(
        orderId,
        line.variantId,
        line.name,
        skuOf.get(line.variantId).sku,
        line.size,
        line.color,
        line.unitPriceCents,
        line.quantity,
      );
    }

    db.prepare(
      'INSERT INTO payments (order_id, provider, status, amount_cents) VALUES (?, ?, ?, ?)',
    ).run(orderId, provider.name, 'pending', totalCents);

    db.prepare('DELETE FROM cart_items WHERE cart_id = ?').run(cartId);
    db.prepare('UPDATE carts SET discount_code = NULL WHERE id = ?').run(
      cartId,
    );

    return {
      id: orderId,
      orderNumber,
      totalCents,
      discountCode: code,
      items: cart.items.map((line) => ({
        variantId: line.variantId,
        quantity: line.quantity,
      })),
    };
  })();
}

// Step 3a: the payment went through.
function settle(db, orderId, reference) {
  db.transaction(() => {
    db.prepare(
      "UPDATE payments SET status = 'succeeded', provider_ref = ? WHERE order_id = ?",
    ).run(reference, orderId);
    db.prepare(
      "UPDATE orders SET status = 'paid', payment_status = 'paid' WHERE id = ?",
    ).run(orderId);
  })();
}

// Step 3b: the payment failed. Undo the reservation (stock, bag, discount use) and
// keep the order on record as cancelled, so the customer can simply try again.
function release(db, order, cartId) {
  db.transaction(() => {
    const cartExists = db
      .prepare('SELECT 1 FROM carts WHERE id = ?')
      .get(cartId);
    const giveBack = db.prepare(
      'UPDATE product_variants SET stock = stock + ? WHERE id = ?',
    );
    const refill = db.prepare(
      `INSERT INTO cart_items (cart_id, variant_id, quantity) VALUES (?, ?, ?)
       ON CONFLICT (cart_id, variant_id) DO UPDATE SET quantity = MIN(quantity + excluded.quantity, ?)`,
    );
    for (const item of order.items) {
      giveBack.run(item.quantity, item.variantId);
      if (cartExists)
        refill.run(cartId, item.variantId, item.quantity, MAX_LINE_QTY);
    }

    if (order.discountCode) {
      db.prepare(
        'UPDATE discount_codes SET used_count = MAX(used_count - 1, 0) WHERE code = ?',
      ).run(order.discountCode);
      if (cartExists)
        db.prepare(
          'UPDATE carts SET discount_code = COALESCE(discount_code, ?) WHERE id = ?',
        ).run(order.discountCode, cartId);
    }

    db.prepare("UPDATE payments SET status = 'failed' WHERE order_id = ?").run(
      order.id,
    );
    db.prepare(
      "UPDATE orders SET status = 'cancelled', payment_status = 'failed' WHERE id = ?",
    ).run(order.id);
  })();
}

/*
  Returns { order, accessToken }, or throws:
    422 for a bag/validation problem, 402 payment_failed, 503 no payment provider.
  shortcut: if the server dies between charging and settle(), the order stays
  "pending" with stock taken; a real provider needs webhooks to reconcile that.
*/
export async function placeOrder(db, provider, { cartId, userId, input }) {
  if (!provider)
    throw new HttpError(
      503,
      'payments_unavailable',
      'Payments are not available right now.',
    );

  const method = db
    .prepare(`${METHODS} AND id = ?`)
    .get(input.deliveryMethodId);
  if (!method) {
    const message = 'Choose a delivery method.';
    throw new HttpError(422, 'invalid_delivery', message, {
      deliveryMethodId: message,
    });
  }

  const token = randomBytes(24).toString('base64url');
  const order = reserve(db, { cartId, userId, input, method, token, provider });

  let payment;
  try {
    payment = await provider.charge({
      orderNumber: order.orderNumber,
      amountCents: order.totalCents,
      outcome: input.paymentOutcome,
    });
  } catch (error) {
    console.error('[payment]', error);
    payment = {
      status: 'failed',
      message: 'The payment could not be processed.',
    };
  }

  if (payment.status !== 'succeeded') {
    release(db, order, cartId);
    throw new HttpError(
      402,
      'payment_failed',
      payment.message ?? 'The payment was not accepted.',
    );
  }

  settle(db, order.id, payment.reference ?? null);
  return {
    order: getOrderFor(db, order.orderNumber, { token }),
    accessToken: token,
  };
}
