import { useMemo, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, X } from 'lucide-react';

import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { ErrorNotice, ProductGridSkeleton } from '@/components/ui/Status';
import ProductCard from '@/components/shop/ProductCard';
import FilterPanel from '@/components/shop/FilterPanel';
import FilterSheet from '@/components/shop/FilterSheet';
import Pagination from '@/components/shop/Pagination';
import NotFound from '@/pages/NotFound';
import useApi from '@/lib/useApi';
import useDocumentTitle from '@/lib/useDocumentTitle';
import { productsPath } from '@/lib/catalog';
import {
  SORTS,
  PRICE_RANGES,
  parseFilters,
  toSearchParams,
  priceLabel,
} from '@/lib/filters';

const SCOPES = {
  all: { eyebrow: 'Shop', title: 'All clothing' },
  new: { eyebrow: 'Just arrived', title: 'New in' },
  women: { eyebrow: 'Shop', title: 'Women' },
  men: { eyebrow: 'Shop', title: 'Men' },
  search: { eyebrow: 'Search', title: 'Search' },
};

const SEGMENTS = ['new', 'women', 'men'];

// Stable empty value for the filter panel while the first request is loading.
const NO_FACETS = { categories: [], sizes: [], colors: [] };

/*
  One page component serves four routes:
    /shop, /shop/new, /shop/women, /shop/men   and   /search (scope="search")
  Any other /shop/<something> shows the 404 page.
*/
export default function Shop({ scope }) {
  const { segment } = useParams();

  if (segment && !SEGMENTS.includes(segment)) return <NotFound />;

  const resolved = scope ?? segment ?? 'all';
  // key: switching between Women, Men, etc. starts the listing fresh.
  return <Listing key={resolved} scope={resolved} />;
}

function SearchForm({ initial, onSubmit }) {
  return (
    <form
      role="search"
      className="mt-8 flex max-w-140 items-end gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(
          String(new FormData(event.currentTarget).get('q') ?? '').trim(),
        );
      }}
    >
      <Input
        className="flex-1"
        label="Search"
        name="q"
        type="search"
        defaultValue={initial}
        placeholder="Linen, coat, trouser"
        autoComplete="off"
      />
      <Button type="submit">Search</Button>
    </form>
  );
}

function Listing({ scope }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => parseFilters(searchParams), [searchParams]);

  // The search page waits for a word before asking the API for anything.
  const awaitingSearch = scope === 'search' && !filters.q;
  const { data, error, loading, retry } = useApi(
    awaitingSearch ? null : productsPath(scope, filters),
  );
  const {
    items = [],
    total = 0,
    page = 1,
    pageCount = 1,
    facets = NO_FACETS,
  } = data ?? {};

  const [sheetOpen, setSheetOpen] = useState(false);
  const filterButtonRef = useRef(null);
  const resultsRef = useRef(null);

  const { eyebrow, title } = SCOPES[scope];
  useDocumentTitle(title);

  /* ---------- changing filters = changing the URL ---------- */

  // Any change resets to page 1, unless the patch itself sets a page.
  function update(patch, { push = false } = {}) {
    setSearchParams(toSearchParams({ ...filters, page: 1, ...patch }), {
      replace: !push,
    });
  }

  function toggle(key, value) {
    const current = filters[key];
    update({
      [key]: current.includes(value)
        ? current.filter((v) => v !== value)
        : [...current, value],
    });
  }

  function setPrice(range) {
    update({ min: range.min, max: range.max });
  }

  function clearAll() {
    setSearchParams(toSearchParams({ q: filters.q, sort: filters.sort }), {
      replace: true,
    });
  }

  function goToPage(number) {
    update({ page: number }, { push: true });
    resultsRef.current?.scrollIntoView({ block: 'start' });
  }

  /* ---------- active filter chips ---------- */

  const priceActive = filters.min != null || filters.max != null;
  const chips = [
    ...filters.category.map((value) => ({
      key: 'category',
      value,
      label: value,
    })),
    ...filters.size.map((value) => ({
      key: 'size',
      value,
      label: `Size ${value}`,
    })),
    ...filters.color.map((value) => ({ key: 'color', value, label: value })),
    ...(priceActive
      ? [
          {
            key: 'price',
            value: 'price',
            label: priceLabel(filters.min, filters.max),
          },
        ]
      : []),
  ];

  function removeChip(chip) {
    if (chip.key === 'price') setPrice(PRICE_RANGES[0]);
    else toggle(chip.key, chip.value);
  }

  const countLabel = `${total} ${total === 1 ? 'piece' : 'pieces'}`;

  const panel = (
    <FilterPanel
      filters={filters}
      facets={facets}
      onToggle={toggle}
      onPrice={setPrice}
    />
  );

  return (
    <main className="container-page pb-24 pt-12 md:pt-16">
      <header>
        <p className="type-label text-umber">{eyebrow}</p>
        <h1 className="mt-4 font-display text-h1 font-light">{title}</h1>
        {scope === 'search' && filters.q && (
          <p className="mt-3 text-body text-umber">Results for “{filters.q}”</p>
        )}
        {scope === 'search' && (
          <SearchForm
            key={filters.q}
            initial={filters.q}
            onSubmit={(q) => update({ q })}
          />
        )}
      </header>

      {awaitingSearch ? (
        <p className="mt-16 max-w-[62ch] text-body text-umber">
          Search by name, category or fabric, for example “linen”, “coat” or
          “merino”.
        </p>
      ) : (
        <>
          {/* Toolbar */}
          <div className="mt-10 flex items-center justify-between gap-4 border-y border-stone py-2">
            <div className="flex items-center gap-4">
              <button
                ref={filterButtonRef}
                type="button"
                onClick={() => setSheetOpen(true)}
                className="type-label -ml-2 inline-flex h-11 items-center gap-2 px-2 lg:hidden"
              >
                <SlidersHorizontal
                  size={16}
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                Filters{chips.length > 0 && ` (${chips.length})`}
              </button>
              <p role="status" className="text-small text-umber">
                {data ? countLabel : 'Loading'}
              </p>
            </div>

            <label className="flex items-center gap-3">
              <span className="type-label text-umber">Sort</span>
              <select
                value={filters.sort}
                onChange={(event) => update({ sort: event.target.value })}
                className="h-11 cursor-pointer rounded-none border-0 border-b border-stone bg-transparent pr-2 text-small text-ink outline-none focus:border-ink"
              >
                {SORTS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-12 lg:grid-cols-12">
            {/* Desktop sidebar */}
            <aside
              aria-label="Filters"
              className="hidden min-w-0 lg:col-span-3 lg:block lg:sticky lg:top-24 lg:max-h-[calc(100dvh-8rem)] lg:self-start lg:overflow-y-auto lg:pr-4"
            >
              {panel}
              {chips.length > 0 && (
                <button
                  type="button"
                  onClick={clearAll}
                  className="type-label link-draw mt-2"
                >
                  Clear all
                </button>
              )}
            </aside>

            <section
              ref={resultsRef}
              aria-label="Products"
              aria-busy={loading}
              className="min-w-0 scroll-mt-24 lg:col-span-9"
            >
              {chips.length > 0 && (
                <ul className="mb-8 flex flex-wrap items-center gap-2">
                  {chips.map((chip) => (
                    <li key={`${chip.key}-${chip.value}`}>
                      <button
                        type="button"
                        onClick={() => removeChip(chip)}
                        aria-label={`Remove filter: ${chip.label}`}
                        className="inline-flex h-9 items-center gap-2 border border-stone px-3 text-small transition-colors duration-(--duration-hover) ease-meridiem hover:border-ink"
                      >
                        {chip.label}
                        <X size={14} strokeWidth={1.5} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                  <li className="lg:hidden">
                    <button
                      type="button"
                      onClick={clearAll}
                      className="type-label link-draw ml-2"
                    >
                      Clear all
                    </button>
                  </li>
                </ul>
              )}

              {error ? (
                <ErrorNotice error={error} onRetry={retry} />
              ) : !data ? (
                <ProductGridSkeleton count={12} />
              ) : items.length > 0 ? (
                // While a new answer loads, the old one stays visible but dimmed.
                <div
                  className={[
                    'grid grid-cols-2 gap-x-4 gap-y-12 md:grid-cols-3 md:gap-x-6 xl:grid-cols-4',
                    'transition-opacity duration-(--duration-hover) ease-meridiem',
                    loading ? 'opacity-60' : '',
                  ].join(' ')}
                >
                  {items.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>
              ) : (
                <div className="py-16">
                  <h2 className="font-display text-h3">Nothing matches.</h2>
                  <p className="mt-3 max-w-[62ch] text-body text-umber">
                    Try removing a filter or searching for something else.
                  </p>
                  <Button
                    variant="secondary"
                    className="mt-8"
                    onClick={clearAll}
                  >
                    Clear filters
                  </Button>
                </div>
              )}

              {data && (
                <Pagination
                  page={page}
                  pageCount={pageCount}
                  onChange={goToPage}
                />
              )}
            </section>
          </div>

          {/* Mobile / tablet filter sheet */}
          <FilterSheet
            open={sheetOpen}
            onClose={() => setSheetOpen(false)}
            returnFocusRef={filterButtonRef}
            footer={
              <>
                <button
                  type="button"
                  onClick={clearAll}
                  className="type-label link-draw"
                >
                  Clear all
                </button>
                <Button onClick={() => setSheetOpen(false)}>
                  {data ? `Show ${countLabel}` : 'Show results'}
                </Button>
              </>
            }
          >
            {panel}
          </FilterSheet>
        </>
      )}
    </main>
  );
}
