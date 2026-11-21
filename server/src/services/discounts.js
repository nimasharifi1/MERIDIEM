import { HttpError } from '../utils/httpError.js';

const money = (cents) =>
  (cents / 100).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  });

/*
  Checks a code against a subtotal and returns { code, amountCents }, or throws a
  422 whose message is safe to show to the customer. Used by the cart now and by
  checkout later (which also counts the use). Prices come from the database, never
  from the client.
*/
export function validateDiscount(db, code, subtotalCents) {
  const fail = (message) =>
    new HttpError(422, 'invalid_discount', message, { code: message });

  // The column is COLLATE NOCASE, so "welcome10" finds "WELCOME10".
  const row = db
    .prepare('SELECT * FROM discount_codes WHERE code = ?')
    .get(String(code).trim());
  const now = new Date().toISOString();

  if (!row || !row.is_active) throw fail('This code is not valid.');
  if (row.starts_at && row.starts_at > now)
    throw fail('This code is not valid yet.');
  if (row.expires_at && row.expires_at <= now)
    throw fail('This code has expired.');
  if (row.max_uses != null && row.used_count >= row.max_uses)
    throw fail('This code has been fully redeemed.');
  if (subtotalCents < row.min_subtotal_cents) {
    throw fail(
      `Spend ${money(row.min_subtotal_cents)} or more to use this code.`,
    );
  }

  const amountCents =
    row.type === 'percent'
      ? Math.round((subtotalCents * row.value) / 100)
      : Math.min(row.value, subtotalCents);

  return { code: row.code, amountCents };
}
