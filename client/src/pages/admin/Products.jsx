import { Link, useSearchParams } from 'react-router-dom';

import { Select } from '@/components/admin/fields';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { ErrorNotice, PageSkeleton } from '@/components/ui/Status';
import { formatPrice } from '@/lib/format';
import useApi from '@/lib/useApi';
import useDocumentTitle from '@/lib/useDocumentTitle';

const SORTS = [
  ['', 'Newest'],
  ['name', 'Name'],
  ['price_asc', 'Price, low to high'],
  ['price_desc', 'Price, high to low'],
  ['stock_asc', 'Stock, lowest first'],
];

function stockText(p) {
  if (p.stockTotal === 0) return 'Sold out';
  return `${p.stockTotal} in stock${p.lowStockVariants ? `, ${p.lowStockVariants} low` : ''}`;
}

/* The product table. All filters live in the address bar, so a filtered list can be bookmarked and Back works. */
export default function Products() {
  const [params, setParams] = useSearchParams();
  const { data, error, retry } = useApi(`/api/admin/products?${params}`);
  useDocumentTitle('Products · Admin');

  function setParam(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete('page'); // a new filter starts on page 1
    setParams(next);
  }

  const pageLink = (page) => {
    const next = new URLSearchParams(params);
    next.set('page', String(page));
    return { search: next.toString() };
  };

  return (
    <main className="px-4 pb-24 pt-8 md:px-8 md:pt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-h2">Products</h1>
        <Button as={Link} to="/admin/products/new">
          New product
        </Button>
      </div>

      <div className="mt-8 grid gap-x-6 gap-y-6 sm:grid-cols-2 xl:grid-cols-5">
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
            placeholder="Name, slug or SKU"
          />
        </form>
        <Select
          label="Department"
          value={params.get('department') ?? ''}
          onChange={(e) => setParam('department', e.target.value)}
        >
          <option value="">All</option>
          <option value="women">Women</option>
          <option value="men">Men</option>
        </Select>
        <Select
          label="Status"
          value={params.get('status') ?? ''}
          onChange={(e) => setParam('status', e.target.value)}
        >
          <option value="">All</option>
          <option value="active">Visible</option>
          <option value="archived">Archived</option>
        </Select>
        <Select
          label="Stock"
          value={params.get('stock') ?? ''}
          onChange={(e) => setParam('stock', e.target.value)}
        >
          <option value="">All</option>
          <option value="low">Running low</option>
          <option value="out">Sold out</option>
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
          <p className="text-body text-umber">
            No products match these filters.
          </p>
        ) : (
          <>
            <p className="mb-2 text-small text-umber">
              {data.total} {data.total === 1 ? 'product' : 'products'}
            </p>
            <ul className="border-t border-stone">
              {data.items.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center gap-4 border-b border-stone py-4"
                >
                  <div className="size-14 shrink-0 bg-bone">
                    {p.image && (
                      <img
                        src={p.image}
                        alt=""
                        loading="lazy"
                        className="size-full object-cover"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/admin/products/${p.id}`}
                      className="link-draw text-body"
                    >
                      {p.name}
                    </Link>
                    <p className="truncate text-small text-umber">
                      {p.category} · {p.department}
                      {!p.isActive && ' · Archived'}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="type-price tabular-nums">
                      {formatPrice(p.priceCents)}
                    </p>
                    <p
                      className={`text-small ${p.stockTotal === 0 || p.lowStockVariants ? 'text-error' : 'text-umber'}`}
                    >
                      {stockText(p)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>

            {data.pageCount > 1 && (
              <nav
                aria-label="Pages"
                className="mt-8 flex items-center justify-between gap-4"
              >
                {data.page > 1 ? (
                  <Button
                    as={Link}
                    to={pageLink(data.page - 1)}
                    variant="secondary"
                  >
                    Previous
                  </Button>
                ) : (
                  <span />
                )}
                <p className="text-small text-umber">
                  Page {data.page} of {data.pageCount}
                </p>
                {data.page < data.pageCount ? (
                  <Button
                    as={Link}
                    to={pageLink(data.page + 1)}
                    variant="secondary"
                  >
                    Next
                  </Button>
                ) : (
                  <span />
                )}
              </nav>
            )}
          </>
        )}
      </div>
    </main>
  );
}
