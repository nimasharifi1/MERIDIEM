// The cart shows an estimate with the cheapest active method; checkout (Task 4)
// lets the customer choose and reuses shippingFor().
export function cheapestMethod(db) {
  return (
    db
      .prepare(
        'SELECT id, name, price_cents, free_over_cents FROM delivery_methods WHERE is_active = 1 ORDER BY price_cents, id LIMIT 1',
      )
      .get() ?? null
  );
}

// Free once the merchandise total (after discount) reaches the method's threshold.
export function shippingFor(method, merchandiseCents) {
  if (!method) return 0;
  if (
    method.free_over_cents != null &&
    merchandiseCents >= method.free_over_cents
  )
    return 0;
  return method.price_cents;
}
