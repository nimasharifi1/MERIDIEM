import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.SESSION_SECRET ??= 'test-secret-'.padEnd(48, 'x');

import { openDatabase } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrate.js';
import { seedCatalog } from '../src/db/seed/seed.js';
import { addItem, createCart, newGuestToken } from '../src/services/cart.js';
import {
  cancelPayment,
  capturePayment,
  expireStale,
  placeOrder,
} from '../src/services/checkout.js';
import { createPaypal } from '../src/services/payments/paypal.js';

/* ---------- the PayPal provider, against a fake fetch ---------- */

function fakeFetch(responses) {
  const f = async (url, options) => {
    f.calls.push({ url, options });
    const next = responses.shift();
    return {
      ok: next.status < 400,
      status: next.status,
      json: async () => next.body,
    };
  };
  f.calls = [];
  return f;
}

const TOKEN = { status: 200, body: { access_token: 'tok', expires_in: 3600 } };
const captured = (status, value = '123.40', currency = 'USD') => ({
  status: 201,
  body: {
    status: 'COMPLETED',
    purchase_units: [
      {
        payments: {
          captures: [
            {
              id: 'CAP1',
              status,
              amount: { value: value, currency_code: currency },
            },
          ],
        },
      },
    ],
  },
});
const make = (responses) => {
  const fetchImpl = fakeFetch(responses);
  return {
    fetchImpl,
    paypal: createPaypal({
      clientId: 'id',
      clientSecret: 'secret',
      env: 'sandbox',
      fetchImpl,
    }),
  };
};

test('paypal: creates an order with the exact amount and an idempotency key, and reuses its token', async () => {
  const { fetchImpl, paypal } = make([
    TOKEN,
    { status: 201, body: { id: 'ORD1' } },
    captured('COMPLETED'),
  ]);

  assert.deepEqual(
    await paypal.createPayment({ orderNumber: 'MER-X', amountCents: 12305 }),
    { reference: 'ORD1' },
  );

  const [tokenCall, createCall] = fetchImpl.calls;
  assert.equal(
    tokenCall.url,
    'https://api-m.sandbox.paypal.com/v1/oauth2/token',
  );
  assert.equal(
    tokenCall.options.headers.Authorization,
    'Basic ' + Buffer.from('id:secret').toString('base64'),
  );
  assert.equal(
    createCall.url,
    'https://api-m.sandbox.paypal.com/v2/checkout/orders',
  );
  assert.equal(createCall.options.headers['PayPal-Request-Id'], 'create-MER-X');
  const unit = JSON.parse(createCall.options.body).purchase_units[0];
  assert.deepEqual(unit.amount, { currency_code: 'USD', value: '123.05' });

  assert.deepEqual(await paypal.capture({ reference: 'ORD1' }), {
    status: 'succeeded',
    reference: 'CAP1',
    amountCents: 12340,
  });
  assert.equal(
    fetchImpl.calls.filter((c) => c.url.endsWith('/oauth2/token')).length,
    1,
  ); // token reused
});

test('paypal: declines are "failed", a pending capture is "pending", other trouble throws', async () => {
  const declined = make([
    TOKEN,
    { status: 422, body: { details: [{ issue: 'INSTRUMENT_DECLINED' }] } },
  ]);
  assert.equal(
    (await declined.paypal.capture({ reference: 'ORD1' })).status,
    'failed',
  );

  const pending = make([TOKEN, captured('PENDING')]);
  assert.equal(
    (await pending.paypal.capture({ reference: 'ORD1' })).status,
    'pending',
  );

  const broken = make([TOKEN, { status: 500, body: {} }]);
  await assert.rejects(broken.paypal.capture({ reference: 'ORD1' }), /500/);

  const odd = make([
    TOKEN,
    { status: 422, body: { details: [{ issue: 'ORDER_NOT_APPROVED' }] } },
  ]);
  await assert.rejects(
    odd.paypal.capture({ reference: 'ORD1' }),
    /ORDER_NOT_APPROVED/,
  );

  const foreign = make([TOKEN, captured('COMPLETED', '10.00', 'EUR')]);
  assert.equal(
    (await foreign.paypal.capture({ reference: 'ORD1' })).amountCents,
    null,
  ); // wrong currency never matches a total
});

test('paypal: lookup tells paid, pending and unpaid apart', async () => {
  const paid = make([TOKEN, { status: 200, body: captured('COMPLETED').body }]);
  assert.deepEqual(await paid.paypal.lookup('ORD1'), {
    status: 'paid',
    reference: 'CAP1',
    amountCents: 12340,
  });

  const unpaid = make([
    TOKEN,
    { status: 200, body: { status: 'APPROVED', purchase_units: [{}] } },
  ]);
  assert.deepEqual(await unpaid.paypal.lookup('ORD1'), { status: 'unpaid' });
});

/* ---------- the checkout steps, against a fake two-step provider ---------- */

function fakeProvider() {
  const amounts = new Map();
  const provider = {
    name: 'paypal',
    isSimulation: false,
    captures: 0,
    next: null, // set to force the next capture/lookup answer (or an Error to throw)
    async createPayment({ orderNumber, amountCents }) {
      if (provider.failCreate) throw new Error('PayPal is down');
      amounts.set(`PP-${orderNumber}`, amountCents);
      return { reference: `PP-${orderNumber}` };
    },
    async capture({ reference }) {
      provider.captures++;
      if (provider.next instanceof Error) throw provider.next;
      return (
        provider.next ?? {
          status: 'succeeded',
          reference: `CAP-${reference}`,
          amountCents: amounts.get(reference),
        }
      );
    },
    async lookup() {
      if (provider.next instanceof Error) throw provider.next;
      return provider.next ?? { status: 'unpaid' };
    },
  };
  return provider;
}

function setup() {
  const db = openDatabase(':memory:');
  runMigrations(db);
  seedCatalog(db);
  const variant = db
    .prepare(
      'SELECT id, stock FROM product_variants WHERE stock >= 5 ORDER BY id LIMIT 1',
    )
    .get();
  const deliveryMethodId = db
    .prepare(
      'SELECT id FROM delivery_methods WHERE is_active = 1 ORDER BY id LIMIT 1',
    )
    .get().id;
  const cartId = createCart(db, { guestToken: newGuestToken() });
  addItem(db, cartId, variant.id, 2);

  const input = {
    email: 'ann@example.com',
    fullName: 'Ann Lee',
    line1: '1 Main St',
    line2: '',
    city: 'Paris',
    region: '',
    postalCode: '75001',
    country: 'France',
    phone: '',
    deliveryMethodId,
    paymentOutcome: 'approved',
  };
  return {
    db,
    cartId,
    input,
    startStock: variant.stock,
    stock: () =>
      db
        .prepare('SELECT stock FROM product_variants WHERE id = ?')
        .get(variant.id).stock,
    bag: () =>
      db
        .prepare(
          'SELECT COALESCE(SUM(quantity), 0) AS n FROM cart_items WHERE cart_id = ?',
        )
        .get(cartId).n,
    status: (number) =>
      db.prepare('SELECT status FROM orders WHERE order_number = ?').get(number)
        .status,
    age: () =>
      db
        .prepare("UPDATE orders SET created_at = '2020-01-01T00:00:00.000Z'")
        .run(),
  };
}

async function place(s, provider) {
  const placed = await placeOrder(s.db, provider, {
    cartId: s.cartId,
    userId: null,
    input: s.input,
  });
  return {
    placed,
    number: placed.order.orderNumber,
    who: { token: placed.accessToken },
  };
}

test('two-step payment: place → pending and reserved → capture → paid, and a repeat does not charge again', async () => {
  const s = setup();
  const provider = fakeProvider();
  const { placed, number, who } = await place(s, provider);

  assert.equal(placed.order.status, 'pending');
  assert.equal(placed.payment.reference, `PP-${number}`);
  assert.equal(s.stock(), s.startStock - 2);
  assert.equal(s.bag(), 0);

  const done = await capturePayment(s.db, provider, {
    orderNumber: number,
    who,
    cartId: s.cartId,
  });
  assert.deepEqual(
    [done.order.status, done.order.paymentStatus],
    ['paid', 'paid'],
  );
  const payment = s.db
    .prepare('SELECT status, provider_ref FROM payments')
    .get();
  assert.deepEqual(
    { ...payment },
    { status: 'succeeded', provider_ref: `CAP-PP-${number}` },
  );

  await capturePayment(s.db, provider, {
    orderNumber: number,
    who,
    cartId: s.cartId,
  });
  assert.equal(provider.captures, 1);
});

test('two-step payment: only the order holder can capture', async () => {
  const s = setup();
  const provider = fakeProvider();
  const { number } = await place(s, provider);

  await assert.rejects(
    capturePayment(s.db, provider, {
      orderNumber: number,
      who: { token: 'wrong' },
      cartId: s.cartId,
    }),
    { status: 404 },
  );
  await assert.rejects(
    capturePayment(s.db, provider, {
      orderNumber: number,
      who: {},
      cartId: s.cartId,
    }),
    { status: 404 },
  );
  assert.equal(provider.captures, 0);
  assert.equal(s.status(number), 'pending');
});

test('two-step payment: a decline gives stock and bag back; trouble reaching PayPal gives nothing back', async () => {
  const declined = setup();
  const p1 = fakeProvider();
  const a = await place(declined, p1);
  p1.next = { status: 'failed', message: 'No.' };
  await assert.rejects(
    capturePayment(declined.db, p1, {
      orderNumber: a.number,
      who: a.who,
      cartId: declined.cartId,
    }),
    { status: 402, code: 'payment_failed' },
  );
  assert.deepEqual(
    [declined.status(a.number), declined.stock(), declined.bag()],
    ['cancelled', declined.startStock, 2],
  );

  const unknown = setup();
  const p2 = fakeProvider();
  const b = await place(unknown, p2);
  p2.next = new Error('network');
  await assert.rejects(
    capturePayment(unknown.db, p2, {
      orderNumber: b.number,
      who: b.who,
      cartId: unknown.cartId,
    }),
    { status: 502, code: 'payment_unconfirmed' },
  );
  assert.deepEqual(
    [unknown.status(b.number), unknown.stock()],
    ['pending', unknown.startStock - 2],
  ); // money may have moved: keep it reserved
});

test('two-step payment: a wrong captured amount is never marked paid', async () => {
  const s = setup();
  const provider = fakeProvider();
  const { number, who } = await place(s, provider);
  provider.next = { status: 'succeeded', reference: 'CAP', amountCents: 1 };

  await assert.rejects(
    capturePayment(s.db, provider, {
      orderNumber: number,
      who,
      cartId: s.cartId,
    }),
    { status: 502, code: 'payment_mismatch' },
  );
  assert.equal(s.status(number), 'pending');
});

test('two-step payment: cancelling releases once, and a cancelled order cannot be captured', async () => {
  const s = setup();
  const provider = fakeProvider();
  const { number, who } = await place(s, provider);

  cancelPayment(s.db, { orderNumber: number, who, cartId: s.cartId });
  cancelPayment(s.db, { orderNumber: number, who, cartId: s.cartId }); // repeat: nothing more is given back
  assert.deepEqual(
    [s.status(number), s.stock(), s.bag()],
    ['cancelled', s.startStock, 2],
  );
  await assert.rejects(
    capturePayment(s.db, provider, {
      orderNumber: number,
      who,
      cartId: s.cartId,
    }),
    { status: 409 },
  );
});

test('two-step payment: if PayPal cannot create the payment, the order is undone', async () => {
  const s = setup();
  const provider = fakeProvider();
  provider.failCreate = true;

  await assert.rejects(place(s, provider), {
    status: 502,
    code: 'payment_unavailable',
  });
  assert.deepEqual([s.stock(), s.bag()], [s.startStock, 2]);
});

test('cleanup: releases unpaid old orders, confirms paid ones, leaves fresh and pending ones alone', async () => {
  // unpaid and old → released
  const a = setup();
  const pa = fakeProvider();
  const oldUnpaid = await place(a, pa);
  assert.deepEqual(await expireStale(a.db, pa), { released: 0, settled: 0 }); // too fresh
  a.age();
  assert.deepEqual(await expireStale(a.db, pa), { released: 1, settled: 0 });
  assert.deepEqual(
    [a.status(oldUnpaid.number), a.stock()],
    ['cancelled', a.startStock],
  );

  // paid at PayPal but the browser never came back → confirmed
  const b = setup();
  const pb = fakeProvider();
  const orphan = await place(b, pb);
  b.age();
  pb.next = {
    status: 'paid',
    reference: 'CAP9',
    amountCents: b.db.prepare('SELECT total_cents AS t FROM orders').get().t,
  };
  assert.deepEqual(await expireStale(b.db, pb), { released: 0, settled: 1 });
  assert.equal(b.status(orphan.number), 'paid');

  // still pending at PayPal, or PayPal unreachable → left alone
  const c = setup();
  const pc = fakeProvider();
  const waiting = await place(c, pc);
  c.age();
  pc.next = { status: 'pending' };
  assert.deepEqual(await expireStale(c.db, pc), { released: 0, settled: 0 });
  pc.next = new Error('network');
  assert.deepEqual(await expireStale(c.db, pc), { released: 0, settled: 0 });
  assert.deepEqual(
    [c.status(waiting.number), c.stock()],
    ['pending', c.startStock - 2],
  );
});
