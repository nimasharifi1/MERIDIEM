import { Link, useSearchParams } from 'react-router-dom';

import { Select } from '@/components/admin/fields';
import Pagination from '@/components/admin/Pagination';
import Input from '@/components/ui/Input';
import { ErrorNotice, PageSkeleton } from '@/components/ui/Status';
import { formatPrice } from '@/lib/format';
import { formatDate } from '@/lib/orders';
import useApi from '@/lib/useApi';
import useDocumentTitle from '@/lib/useDocumentTitle';

const SORTS = [
  ['', 'Newest'],
  ['name', 'Name'],
  ['spent', 'Most spent'],
];

export default function Customers() {
  const [params, setParams] = useSearchParams();
  const { data, error, retry } = useApi(`/api/admin/customers?${params}`);
  useDocumentTitle('Customers · Admin');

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
      <h1 className="font-display text-h2">Customers</h1>
      <p className="mt-2 max-w-[62ch] text-small text-umber">
        Registered customers. Guests who checked out without an account appear
        only under Orders. Orders and spending count paid orders only.
      </p>

      <div className="mt-8 grid gap-x-6 gap-y-6 sm:grid-cols-2">
        <form
          role="search"
          key={params.get('q') ?? ''}
          onSubmit={(event) => {
            event.preventDefault();
            setParam('q', new FormData(event.currentTarget).get('q').trim());
          }}
        >
          <Input
            label="Search"
            name="q"
            type="search"
            defaultValue={params.get('q') ?? ''}
            placeholder="Name or email"
          />
        </form>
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
          <p className="text-body text-umber">No customers match.</p>
        ) : (
          <>
            <p className="mb-2 text-small text-umber">
              {data.total} {data.total === 1 ? 'customer' : 'customers'}
            </p>
            <ul className="border-t border-stone">
              {data.items.map((c) => (
                <li
                  key={c.id}
                  className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b border-stone py-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-body">{c.name}</p>
                    <p className="truncate text-small text-umber">
                      {c.email} · joined {formatDate(c.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-baseline gap-6">
                    {c.paidOrders > 0 ? (
                      <Link
                        to={`/admin/orders?q=${encodeURIComponent(c.email)}`}
                        className="link-draw text-small"
                      >
                        {c.paidOrders} {c.paidOrders === 1 ? 'order' : 'orders'}
                      </Link>
                    ) : (
                      <p className="text-small text-umber">No orders</p>
                    )}
                    <p className="type-price tabular-nums">
                      {formatPrice(c.spentCents)}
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
