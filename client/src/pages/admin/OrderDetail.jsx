import { Link, useParams } from 'react-router-dom';

import { Section } from '@/components/admin/fields';
import Button from '@/components/ui/Button';
import { ErrorNotice, PageSkeleton } from '@/components/ui/Status';
import { apiSend } from '@/lib/api';
import { formatPrice } from '@/lib/format';
import { formatDate, statusLabel } from '@/lib/orders';
import useAction from '@/lib/useAction';
import useApi from '@/lib/useApi';
import useDocumentTitle from '@/lib/useDocumentTitle';

const ACTIONS = {
  processing: { label: 'Mark as processing' },
  shipped: { label: 'Mark as shipped' },
  delivered: { label: 'Mark as delivered' },
  cancelled: {
    label: 'Cancel order',
    confirm:
      'Cancel this order? The items go back into stock and the payment is marked refunded in our records.',
  },
  refunded: {
    label: 'Mark as refunded',
    confirm:
      'Mark this order as refunded? The payment is marked refunded in our records. Stock is not changed.',
  },
};

function Row({ label, value }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function StatusActions({ order, onChanged }) {
  const action = useAction();

  function change(next) {
    // shortcut: the browser's confirm box, replace with a styled dialog in the polish phase.
    const { confirm } = ACTIONS[next];
    if (confirm && !window.confirm(confirm)) return;
    action.run(async () => {
      await apiSend('PATCH', `/api/admin/orders/${order.orderNumber}`, {
        status: next,
      });
      onChanged();
    });
  }

  if (order.nextStatuses.length === 0) {
    return (
      <p className="text-body text-umber">
        This order is {statusLabel(order.status).toLowerCase()} and cannot
        change any more.
      </p>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap gap-3">
        {order.nextStatuses.map((next) => (
          <Button
            key={next}
            variant="secondary"
            onClick={() => change(next)}
            loading={action.pending}
          >
            {ACTIONS[next].label}
          </Button>
        ))}
      </div>
      {action.formError && (
        <p role="alert" className="mt-4 text-small text-error">
          {action.formError}
        </p>
      )}
    </div>
  );
}

export default function OrderDetail() {
  const { orderNumber } = useParams();
  const { data, error, loading, retry } = useApi(
    `/api/admin/orders/${encodeURIComponent(orderNumber)}`,
  );
  useDocumentTitle(`${orderNumber} · Admin`);

  if (error) {
    return (
      <main className="px-4 py-12 md:px-8">
        <ErrorNotice error={error} onRetry={retry} />
      </main>
    );
  }
  if (loading || !data) return <PageSkeleton />;

  const order = data.order;
  const a = order.shippingAddress;

  return (
    <main className="max-w-230 px-4 pb-24 pt-8 md:px-8 md:pt-12">
      <Link to="/admin/orders" className="link-draw text-small">
        ← All orders
      </Link>
      <h1 className="mt-4 font-display text-h2">{order.orderNumber}</h1>
      <p className="mt-2 text-small text-umber">
        {formatDate(order.createdAt)} · {statusLabel(order.status)} · payment{' '}
        {order.paymentStatus}
      </p>

      <Section
        title="Status"
        hint="Payments are a development simulation, so refunding or cancelling changes our records only. No money moves."
      >
        <StatusActions order={order} onChanged={retry} />
      </Section>

      <Section title="Items">
        <ul className="border-t border-stone">
          {order.items.map((item, index) => (
            <li
              key={`${item.sku}-${index}`}
              className="flex justify-between gap-4 border-b border-stone py-4"
            >
              <div className="min-w-0">
                <p className="text-body">{item.productName}</p>
                <p className="text-small text-umber">
                  {item.color} · {item.size} · Qty {item.quantity} · {item.sku}
                </p>
              </div>
              <p className="text-body tabular-nums">
                {formatPrice(item.lineTotalCents)}
              </p>
            </li>
          ))}
        </ul>
        <dl className="mt-6 flex max-w-105 flex-col gap-3 text-body tabular-nums">
          <Row label="Subtotal" value={formatPrice(order.subtotalCents)} />
          {order.discountCents > 0 && (
            <Row
              label={`Discount (${order.discountCode})`}
              value={`−${formatPrice(order.discountCents)}`}
            />
          )}
          <Row
            label="Shipping"
            value={
              order.shippingCents === 0
                ? 'Free'
                : formatPrice(order.shippingCents)
            }
          />
        </dl>
        <p className="mt-6 flex max-w-105 items-baseline justify-between gap-4 border-t border-stone pt-6">
          <span className="type-label">Total</span>
          <span className="font-display text-h3 tabular-nums">
            {formatPrice(order.totalCents)}
          </span>
        </p>
      </Section>

      <div className="grid gap-x-10 md:grid-cols-2">
        <Section title="Customer">
          <p className="text-body">{order.email}</p>
          <p className="mt-1 text-small text-umber">
            {order.customer ? (
              <>
                Account: {order.customer.name}.{' '}
                <Link
                  to={`/admin/orders?q=${encodeURIComponent(order.customer.email)}`}
                  className="link-draw"
                >
                  All their orders
                </Link>
              </>
            ) : (
              'Guest checkout (no account).'
            )}
          </p>
        </Section>

        <Section title="Ships to">
          <address className="not-italic leading-relaxed text-body">
            <span className="block">{a.fullName}</span>
            <span className="block">{a.line1}</span>
            {a.line2 && <span className="block">{a.line2}</span>}
            <span className="block">
              {a.postalCode} {a.city}
              {a.region && `, ${a.region}`}
            </span>
            <span className="block">{a.country}</span>
            {a.phone && <span className="block">{a.phone}</span>}
          </address>
          <p className="mt-4 text-small text-umber">
            Delivery: {order.deliveryMethod}
          </p>
        </Section>
      </div>

      <Section title="Payments">
        <ul className="border-t border-stone">
          {order.payments.map((p, index) => (
            <li
              key={index}
              className="flex justify-between gap-4 border-b border-stone py-3 text-body"
            >
              <span>
                {p.provider} · {p.status}
              </span>
              <span className="tabular-nums">{formatPrice(p.amountCents)}</span>
            </li>
          ))}
        </ul>
      </Section>
    </main>
  );
}
