import { Link } from 'react-router-dom';

import Button from '@/components/ui/Button';
import { ErrorNotice } from '@/components/ui/Status';
import { formatDate, statusLabel } from '@/lib/orders';
import useApi from '@/lib/useApi';
import { formatPrice } from '@/lib/format';

export default function OrderHistory() {
  const { data, error, retry } = useApi('/api/orders');

  if (error) return <ErrorNotice error={error} onRetry={retry} />;
  if (!data) {
    return (
      <p role="status" className="text-small text-umber">
        Loading
      </p>
    );
  }

  if (data.items.length === 0) {
    return (
      <div>
        <p className="text-body text-umber">
          You have not placed an order yet.
        </p>
        <Button as={Link} to="/shop" variant="secondary" className="mt-6">
          Browse the shop
        </Button>
      </div>
    );
  }

  return (
    <ul className="border-t border-stone">
      {data.items.map((order) => (
        <li
          key={order.orderNumber}
          className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b border-stone py-5"
        >
          <div>
            <Link
              to={`/order/${order.orderNumber}`}
              className="link-draw text-body"
            >
              {order.orderNumber}
            </Link>
            <p className="mt-1 text-small text-umber">
              {formatDate(order.createdAt)} · {order.itemCount}{' '}
              {order.itemCount === 1 ? 'item' : 'items'}
            </p>
          </div>
          <div className="flex items-baseline gap-6">
            <p className="text-small text-umber">{statusLabel(order.status)}</p>
            <p className="type-price tabular-nums">
              {formatPrice(order.totalCents)}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
