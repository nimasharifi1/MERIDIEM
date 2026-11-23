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
    // clientId is PayPal's PUBLIC id (the browser needs it for the button); the secret never leaves the server.
    payment: provider
      ? {
          name: provider.name,
          isSimulation: provider.isSimulation,
          // Only PayPal has these; the simulation's answer stays exactly {name, isSimulation}.
          ...(provider.clientId && {
            clientId: provider.clientId,
            currency: provider.currency,
            sandbox: provider.sandbox,
          }),
        }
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

// The payment went through. The order is only moved on if it is still pending; if
// it is not (released meanwhile), the money is recorded and a person must look.
function settle(db, orderId, reference) {
  db.transaction(() => {
    const moved = db
      .prepare(
        "UPDATE orders SET status = 'paid', payment_status = 'paid' WHERE id = ? AND status = 'pending'",
      )
      .run(orderId).changes;
    if (!moved)
      console.error(
        `[payment] order id ${orderId} was paid but is no longer pending: needs manual review`,
      );
    db.prepare(
      "UPDATE payments SET status = 'succeeded', provider_ref = COALESCE(?, provider_ref) WHERE order_id = ?",
    ).run(reference, orderId);
  })();
}

// The payment failed or was abandoned. Undo the reservation (stock, bag, discount use) and
// keep the order on record as cancelled, so the customer can simply try again.
// Does nothing (returns false) unless the order is still pending, so it can never give stock back twice.
// cartId may be null (the cleanup job has no bag to refill).
function release(db, order, cartId) {
  return db.transaction(() => {
    const current = db
      .prepare('SELECT status FROM orders WHERE id = ?')
      .get(order.id);
    if (current?.status !== 'pending') return false;

    const cartExists =
      cartId != null &&
      db.prepare('SELECT 1 FROM carts WHERE id = ?').get(cartId);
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
    return true;
  })();
}

// The same shape reserve() returns, rebuilt from the database (for steps after the order exists).
function loadReserved(db, orderId) {
  return {
    id: orderId,
    discountCode: db
      .prepare('SELECT discount_code AS code FROM orders WHERE id = ?')
      .get(orderId).code,
    items: db
      .prepare(
        'SELECT variant_id AS variantId, quantity FROM order_items WHERE order_id = ? AND variant_id IS NOT NULL',
      )
      .all(orderId),
  };
}

/*
  Returns { order, accessToken } (and `payment: { provider, reference }` for a provider that
  needs the customer to approve first, such as PayPal), or throws:
    422 for a bag/validation problem, 402 payment_failed, 502 payment_unavailable, 503 no payment provider.
  Direct providers (the simulation) charge here. Two-step providers return a pending order;
  the customer approves, then capturePayment() finishes it.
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

  if (provider.createPayment) {
    let reference;
    try {
      ({ reference } = await provider.createPayment({
        orderNumber: order.orderNumber,
        amountCents: order.totalCents,
      }));
      db.prepare('UPDATE payments SET provider_ref = ? WHERE order_id = ?').run(
        reference,
        order.id,
      );
    } catch (error) {
      console.error('[payment]', error);
      release(db, order, cartId);
      throw new HttpError(
        502,
        'payment_unavailable',
        'Payment is temporarily unavailable. Please try again in a moment.',
      );
    }
    return {
      order: getOrderFor(db, order.orderNumber, { token }),
      accessToken: token,
      payment: { provider: provider.name, reference },
    };
  }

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

/* ---------- finishing a two-step payment ---------- */

// Who may act on an order (its owner, or the holder of its token), plus the facts we need.
// Anyone else gets the same 404 as for a number that does not exist.
function ownedRow(db, orderNumber, who) {
  if (!getOrderFor(db, orderNumber, who))
    throw new HttpError(404, 'not_found', 'Order not found.');
  return db
    .prepare(
      `SELECT o.id, o.status, o.total_cents AS totalCents, p.provider_ref AS ref
       FROM orders o JOIN payments p ON p.order_id = o.id WHERE o.order_number = ?`,
    )
    .get(orderNumber);
}

// The customer approved in PayPal: take the money, verify it, and mark the order paid.
// Calling it again for a paid order just returns the order (safe against double clicks).
export async function capturePayment(
  db,
  provider,
  { orderNumber, who, cartId },
) {
  if (!provider?.capture)
    throw new HttpError(
      503,
      'payments_unavailable',
      'Payments are not available right now.',
    );

  const row = ownedRow(db, orderNumber, who);
  if (row.status === 'paid')
    return { order: getOrderFor(db, orderNumber, who) };
  if (row.status !== 'pending' || !row.ref)
    throw new HttpError(
      409,
      'not_payable',
      'This order can no longer be paid.',
    );

  let result;
  try {
    result = await provider.capture({ reference: row.ref });
  } catch (error) {
    console.error('[payment]', error);
    // We cannot tell whether the money moved, so NOTHING is released: the cleanup job asks the provider later.
    throw new HttpError(
      502,
      'payment_unconfirmed',
      'We could not confirm your payment yet. Please do not pay again; check your order in a few minutes.',
    );
  }

  if (result.status === 'pending') {
    throw new HttpError(
      409,
      'payment_pending',
      'Your payment is still being processed. We will confirm your order once it clears.',
    );
  }
  if (result.status !== 'succeeded') {
    release(db, loadReserved(db, row.id), cartId);
    throw new HttpError(
      402,
      'payment_failed',
      result.message ?? 'The payment was not accepted.',
    );
  }
  if (result.amountCents !== row.totalCents) {
    console.error(
      `[payment] ${orderNumber}: captured ${result.amountCents}, expected ${row.totalCents}`,
    );
    throw new HttpError(
      502,
      'payment_mismatch',
      'Your payment does not match the order total. Please contact us with your order number.',
    );
  }

  settle(db, row.id, result.reference);
  return { order: getOrderFor(db, orderNumber, who) };
}

// The customer closed or cancelled the PayPal window: give everything back and refill the bag.
export function cancelPayment(db, { orderNumber, who, cartId }) {
  const row = ownedRow(db, orderNumber, who);
  if (row.status === 'pending') release(db, loadReserved(db, row.id), cartId);
  else if (row.status !== 'cancelled')
    throw new HttpError(
      409,
      'not_cancellable',
      'This order has already been paid.',
    );
}

/*
  Cleanup for checkouts nobody finished (a closed tab keeps stock reserved forever otherwise).
  For each pending order older than `minutes`, ask the provider what happened:
    paid with the right amount → confirm it; unpaid → release the stock;
    still pending at the provider, or a wrong amount → leave it for a person.
  shortcut: polling, no webhooks; add PayPal webhooks when the site has a public URL.
*/
export async function expireStale(db, provider, minutes = 30) {
  const result = { released: 0, settled: 0 };
  if (!provider) return result;

  const cutoff = new Date(Date.now() - minutes * 60_000).toISOString();
  const stale = db
    .prepare(
      `SELECT o.id, o.total_cents AS totalCents, p.provider_ref AS ref
       FROM orders o JOIN payments p ON p.order_id = o.id
       WHERE o.status = 'pending' AND p.status = 'pending' AND o.created_at < ?`,
    )
    .all(cutoff);

  for (const row of stale) {
    try {
      const seen =
        row.ref && provider.lookup
          ? await provider.lookup(row.ref)
          : { status: 'unpaid' };
      if (seen.status === 'paid' && seen.amountCents === row.totalCents) {
        settle(db, row.id, seen.reference);
        result.settled++;
      } else if (
        seen.status === 'unpaid' &&
        release(db, loadReserved(db, row.id), null)
      ) {
        result.released++;
      }
    } catch (error) {
      console.error('[sweep]', error); // try again on the next run
    }
  }
  return result;
}
