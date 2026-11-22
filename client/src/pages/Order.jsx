import { Link, useLocation, useParams } from 'react-router-dom';

import Button from '@/components/ui/Button';
import TextLink from '@/components/ui/TextLink';
import { ErrorNotice, PageSkeleton } from '@/components/ui/Status';
import { useAuth } from '@/context/auth';
import { formatDate, readOrderToken, statusLabel } from '@/lib/orders';
import useApi from '@/lib/useApi';
import useDocumentTitle from '@/lib/useDocumentTitle';
import { formatPrice } from '@/lib/format';

/*
  One order, used for the confirmation right after checkout and for looking it up later.
  The server decides who may see it: the signed-in owner, or whoever holds the token.
*/
export default function Order() {
  const { orderNumber } = useParams();
  const location = useLocation();
  const token = location.state?.token ?? readOrderToken(orderNumber);
  const path = `/api/orders/${encodeURIComponent(orderNumber)}${token ? `?token=${encodeURIComponent(token)}` : ''}`;

  const { data, error, loading, retry } = useApi(path);
  useDocumentTitle(`Order ${orderNumber}`);

  if (error?.status === 404) {
    return (
      <main className="container-page pb-24 pt-12 md:pt-16">
        <p className="type-label text-umber">Order</p>
        <h1 className="mt-4 font-display text-h1 font-light">
          We cannot find this order
        </h1>
        <p className="mt-6 max-w-[62ch] text-body text-umber">
          Orders can only be opened by the account that placed them, or from the
          same browser right after checkout.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button as={Link} to="/account">
            Your account
          </Button>
          <Button as={Link} to="/shop" variant="secondary">
            Continue shopping
          </Button>
        </div>
      </main>
    );
  }
  if (error) {
    return (
      <main className="container-page section-y">
        <ErrorNotice error={error} onRetry={retry} />
      </main>
    );
  }
  if (loading || !data) return <PageSkeleton />;

  return (
    <OrderView
      order={data.order}
      justPlaced={Boolean(location.state?.justPlaced)}
    />
  );
}

function Row({ label, value }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function OrderView({ order, justPlaced }) {
  const { user } = useAuth();
  const thanks = justPlaced && order.paymentStatus === 'paid';
  const a = order.shippingAddress;

  return (
    <main className="container-page pb-24 pt-12 md:pt-16">
      <p className="type-label text-umber">
        {thanks ? 'Order confirmed' : 'Order'}
      </p>
      <h1 className="mt-4 font-display text-h1 font-light">
        {thanks ? 'Thank you.' : order.orderNumber}
      </h1>

      {thanks && (
        <div className="mt-6 max-w-[62ch] text-body text-umber">
          <p>
            Your order <span className="text-ink">{order.orderNumber}</span> is
            confirmed.
          </p>
          {/* shortcut: remove this line when a real payment provider replaces the simulator. */}
          <p className="mt-3">
            This store is running a development payment simulation, so nothing
            was charged.
          </p>
          {user ? (
            <p className="mt-3">
              You can find it again under{' '}
              <TextLink as={Link} to="/account" className="text-ink">
                Orders in your account
              </TextLink>
              .
            </p>
          ) : (
            <p className="mt-3">
              We do not send confirmation emails yet, so note your order number.
              To keep a history of your orders,{' '}
              <TextLink as={Link} to="/register" className="text-ink">
                create an account
              </TextLink>{' '}
              (orders placed as a guest are not linked to it).
            </p>
          )}
        </div>
      )}

      {order.status === 'cancelled' && (
        <p role="status" className="mt-6 text-small text-error">
          This order was not completed (the payment was not accepted).
        </p>
      )}

      <div className="mt-12 grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
        <section
          aria-labelledby="items-heading"
          className="min-w-0 lg:col-span-7"
        >
          <h2 id="items-heading" className="font-display text-h3">
            Items
          </h2>
          <ul className="mt-6 border-t border-stone">
            {order.items.map((item) => (
              <li
                key={`${item.sku}`}
                className="flex justify-between gap-4 border-b border-stone py-4"
              >
                <div className="min-w-0">
                  <p className="text-body">{item.productName}</p>
                  <p className="text-small text-umber">
                    {item.color} · {item.size} · Qty {item.quantity}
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
        </section>

        <section
          aria-labelledby="details-heading"
          className="min-w-0 lg:col-span-5"
        >
          <h2 id="details-heading" className="font-display text-h3">
            Details
          </h2>
          <dl className="mt-6 flex flex-col gap-6 border-t border-stone pt-6 text-body">
            <div>
              <dt className="type-label text-umber">Order</dt>
              <dd className="mt-2">{order.orderNumber}</dd>
              <dd className="text-small text-umber">
                {formatDate(order.createdAt)}
              </dd>
            </div>
            <div>
              <dt className="type-label text-umber">Status</dt>
              <dd className="mt-2">{statusLabel(order.status)}</dd>
            </div>
            <div>
              <dt className="type-label text-umber">Email</dt>
              <dd className="mt-2">{order.email}</dd>
            </div>
            <div>
              <dt className="type-label text-umber">Ships to</dt>
              <dd className="mt-2">
                <address className="not-italic leading-relaxed">
                  <span className="block">{a.fullName}</span>
                  <span className="block">{a.line1}</span>
                  {a.line2 && <span className="block">{a.line2}</span>}
                  <span className="block">
                    {a.postalCode} {a.city}
                    {a.region && `, ${a.region}`}
                  </span>
                  <span className="block">{a.country}</span>
                </address>
              </dd>
            </div>
            <div>
              <dt className="type-label text-umber">Delivery</dt>
              <dd className="mt-2">{order.deliveryMethod}</dd>
            </div>
          </dl>
        </section>
      </div>
    </main>
  );
}
