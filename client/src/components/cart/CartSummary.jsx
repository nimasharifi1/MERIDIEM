import { formatPrice } from '@/lib/format';

function Row({ label, value }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

// Every number here was calculated by the server; this only displays them.
export default function CartSummary({ cart }) {
  return (
    <div>
      <dl className="flex flex-col gap-3 text-body tabular-nums">
        <Row label="Subtotal" value={formatPrice(cart.subtotalCents)} />
        {cart.discount && (
          <Row
            label={`Discount (${cart.discount.code})`}
            value={`−${formatPrice(cart.discount.amountCents)}`}
          />
        )}
        <Row
          label="Shipping"
          value={
            cart.shippingCents === 0 ? 'Free' : formatPrice(cart.shippingCents)
          }
        />
      </dl>

      <p className="mt-3 text-small text-umber">
        {cart.freeShippingRemainingCents > 0
          ? `Add ${formatPrice(cart.freeShippingRemainingCents)} for complimentary shipping. `
          : ''}
        Shipping is an estimate; you choose a delivery method at checkout.
      </p>

      <p className="mt-6 flex items-baseline justify-between gap-4 border-t border-stone pt-6">
        <span className="type-label">Total</span>
        <span className="font-display text-h3 tabular-nums">
          {formatPrice(cart.totalCents)}
        </span>
      </p>
    </div>
  );
}
