/*
  PayPal Orders v2, talking to PayPal's REST API directly (no SDK needed).
  Money moves ONLY when capture() succeeds. Amounts are integer cents here and
  decimal strings ("12.30") only in PayPal's requests.

  Provider shape used by services/checkout.js:
    createPayment({ orderNumber, amountCents }) → { reference }        (PayPal order id)
    capture({ reference })  → { status: 'succeeded'|'failed'|'pending', reference?, amountCents?, message? }
    lookup(reference)       → { status: 'paid'|'pending'|'unpaid', reference?, amountCents? }
  Anything unexpected THROWS; the caller then treats the payment as "unknown" and does not release stock.
*/
const BASES = {
  sandbox: 'https://api-m.sandbox.paypal.com',
  live: 'https://api-m.paypal.com',
};
const CURRENCY = 'USD';
const DECLINES = [
  'INSTRUMENT_DECLINED',
  'PAYER_CANNOT_PAY',
  'TRANSACTION_REFUSED',
];

const toDecimal = (cents) =>
  `${Math.trunc(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;
const toCents = (value) => Math.round(Number(value) * 100);

// What PayPal says an order has captured so far.
function readCapture(data) {
  const capture = data.purchase_units?.[0]?.payments?.captures?.[0];
  if (!capture) return { status: 'unpaid' };
  if (capture.status === 'COMPLETED') {
    return {
      status: 'paid',
      reference: capture.id,
      // null when the currency is not ours, so the amount check fails closed.
      amountCents:
        capture.amount?.currency_code === CURRENCY
          ? toCents(capture.amount.value)
          : null,
    };
  }
  return capture.status === 'PENDING'
    ? { status: 'pending', reference: capture.id }
    : { status: 'unpaid' };
}

export function createPaypal({
  clientId,
  clientSecret,
  env = 'sandbox',
  fetchImpl = fetch,
}) {
  const base = BASES[env];
  let cached = null; // { token, expiresAt }

  async function accessToken() {
    if (cached && cached.expiresAt > Date.now() + 30_000) return cached.token;
    const response = await fetchImpl(`${base}/v1/oauth2/token`, {
      method: 'POST',
      headers: {
        Authorization:
          'Basic ' +
          Buffer.from(`${clientId}:${clientSecret}`).toString('base64'),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials',
      signal: AbortSignal.timeout(15_000),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.access_token)
      throw new Error(`PayPal sign-in failed (${response.status})`);
    cached = {
      token: data.access_token,
      expiresAt: Date.now() + data.expires_in * 1000,
    };
    return cached.token;
  }

  // 4xx answers are returned for the caller to read; server errors and auth problems throw.
  async function api(method, path, { body, requestId } = {}) {
    const response = await fetchImpl(`${base}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${await accessToken()}`,
        'Content-Type': 'application/json',
        ...(requestId ? { 'PayPal-Request-Id': requestId } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15_000),
    });
    const data = await response.json().catch(() => ({}));
    if (response.status === 401) cached = null;
    if (
      response.status >= 500 ||
      response.status === 401 ||
      response.status === 429
    ) {
      throw new Error(`PayPal error ${response.status}`);
    }
    return { ok: response.ok, status: response.status, data };
  }

  const provider = {
    name: 'paypal',
    isSimulation: false,
    sandbox: env === 'sandbox',
    currency: CURRENCY,
    clientId, // public by design: the browser needs it to show the PayPal button

    async createPayment({ orderNumber, amountCents }) {
      const { ok, status, data } = await api('POST', '/v2/checkout/orders', {
        requestId: `create-${orderNumber}`,
        body: {
          intent: 'CAPTURE',
          purchase_units: [
            {
              reference_id: orderNumber,
              invoice_id: orderNumber,
              custom_id: orderNumber,
              amount: {
                currency_code: CURRENCY,
                value: toDecimal(amountCents),
              },
            },
          ],
        },
      });
      if (!ok || !data.id)
        throw new Error(`PayPal could not create the order (${status})`);
      return { reference: data.id };
    },

    async capture({ reference }) {
      const { ok, data } = await api(
        'POST',
        `/v2/checkout/orders/${encodeURIComponent(reference)}/capture`,
        {
          requestId: `capture-${reference}`,
          body: {},
        },
      );
      if (!ok) {
        const issues = (data.details ?? []).map((detail) => detail.issue);
        if (issues.includes('ORDER_ALREADY_CAPTURED'))
          return toResult(await provider.lookup(reference));
        if (issues.some((issue) => DECLINES.includes(issue))) {
          return {
            status: 'failed',
            message: 'PayPal declined this payment. Try another way to pay.',
          };
        }
        throw new Error(
          `PayPal capture failed: ${issues.join(', ') || 'unknown'}`,
        );
      }
      return toResult(readCapture(data));
    },

    async lookup(reference) {
      const { ok, status, data } = await api(
        'GET',
        `/v2/checkout/orders/${encodeURIComponent(reference)}`,
      );
      if (!ok) throw new Error(`PayPal lookup failed (${status})`);
      return readCapture(data);
    },
  };

  return provider;
}

function toResult(seen) {
  if (seen.status === 'paid')
    return {
      status: 'succeeded',
      reference: seen.reference,
      amountCents: seen.amountCents,
    };
  if (seen.status === 'pending')
    return { status: 'pending', reference: seen.reference };
  return { status: 'failed', message: 'The payment was not completed.' };
}
