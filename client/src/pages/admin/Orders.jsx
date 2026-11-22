import { Link, useSearchParams } from 'react-router-dom';

import { Select } from '@/components/admin/fields';
import Pagination from '@/components/admin/Pagination';
import Input from '@/components/ui/Input';
import { ErrorNotice, PageSkeleton } from '@/components/ui/Status';
import { formatPrice } from '@/lib/format';
import { formatDate, statusLabel } from '@/lib/orders';
import useApi from '@/lib/useApi';
import useDocumentTitle from '@/lib/useDocumentTitle';

const STATUSES = [
  'pending',
  'paid',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
  'refunded',
];
const PAYMENTS = [
  ['unpaid', 'Unpaid'],
  ['paid', 'Paid'],
  ['failed', 'Failed'],
  ['refunded', 'Refunded'],
];
const SORTS = [
  ['', 'Newest'],
  ['oldest', 'Oldest'],
  ['total_desc', 'Total, high to low'],
  ['total_asc', 'Total, low to high'],
];

/* The order list. Filters live in the address bar, so a filtered list can be bookmarked and Back works. */
export default function Orders() {
  const [params, setParams] = useSearchParams();
  const { data, error, retry } = useApi(`/api/admin/orders?${params}`);
  useDocumentTitle('Orders · Admin');

  function setParam(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete('page');
    setParams(next);
  }

  const pageLink = (page) => {
    const next = new URLSearchParams(params);
    next.set('page', String(page));
    return { search: next.toString() };
  };

  return (
    <main className="px-4 pb-24 pt-8 md:px-8 md:pt-12">
      <h1 className="font-display text-h2">Orders</h1>

      <div className="mt-8 grid gap-x-6 gap-y-6 sm:grid-cols-2 xl:grid-cols-4">
        <form
          role="search"
          key={params.get('q') ?? ''}
          onSubmit={(event) => {
            event.preventDefault();
            setParam('q', new FormData(event.currentTarget).get('q').trim());
          }}
          className="sm:col-span-2 xl:col-span-1"
        >
          <Input
            label="Search"
            name="q"
            type="search"
            defaultValue={params.get('q') ?? ''}
            placeholder="Order number or email"
          />
        </form>
        <Select
          label="Status"
          value={params.get('status') ?? ''}
          onChange={(e) => setParam('status', e.target.value)}
        >
          <option value="">All</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {statusLabel(s)}
            </option>
          ))}
        </Select>
        <Select
          label="Payment"
          value={params.get('payment') ?? ''}
          onChange={(e) => setParam('payment', e.target.value)}
        >
          <option value="">All</option>
          {PAYMENTS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
        <Select
          label="Sort by"
          value={params.get('sort') ?? ''}
          onChange={(e) => setParam('sort', e.target.value)}
        >
          {SORTS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </div>

      <div className="mt-8">
        {error ? (
          <ErrorNotice error={error} onRetry={retry} />
        ) : !data ? (
          <PageSkeleton />
        ) : data.items.length === 0 ? (
          <p className="text-body text-umber">No orders match these filters.</p>
        ) : (
          <>
            <p className="mb-2 text-small text-umber">
              {data.total} {data.total === 1 ? 'order' : 'orders'}
            </p>
            <ul className="border-t border-stone">
              {data.items.map((order) => (
                <li
                  key={order.orderNumber}
                  className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b border-stone py-4"
                >
                  <div className="min-w-0">
                    <Link
                      to={`/admin/orders/${order.orderNumber}`}
                      className="link-draw text-body"
                    >
                      {order.orderNumber}
                    </Link>
                    <p className="truncate text-small text-umber">
                      {order.email} · {formatDate(order.createdAt)} ·{' '}
                      {order.itemCount}{' '}
                      {order.itemCount === 1 ? 'item' : 'items'}
                    </p>
                  </div>
                  <div className="flex items-baseline gap-6">
                    <p className="text-small text-umber">
                      {statusLabel(order.status)}
                    </p>
                    <p className="type-price tabular-nums">
                      {formatPrice(order.totalCents)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
            <Pagination
              page={data.page}
              pageCount={data.pageCount}
              to={pageLink}
            />
          </>
        )}
      </div>
    </main>
  );
}
