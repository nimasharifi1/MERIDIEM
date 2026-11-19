import { useState } from 'react';
import { Link } from 'react-router-dom';

import ProductCard from '@/components/shop/ProductCard';
import TextLink from '@/components/ui/TextLink';
import { ErrorNotice, ProductGridSkeleton } from '@/components/ui/Status';
import useApi from '@/lib/useApi';

/*
  Category rail + four products, as in the reference.
  Desktop: the rail is a vertical list on the left.
  Mobile: the rail becomes a horizontal scrolling row above the products.

  The category names come from the API's facets, so the rail always matches
  what is really in the catalog.

  Overflow note: grid-cols-1 means minmax(0, 1fr), and min-w-0 lets each grid
  item shrink below its content width. Without both, the scrolling tab row
  stretches the column and the whole page becomes wider than the screen.
*/
export default function CategoryShowcase() {
  const [active, setActive] = useState('All');
  const query =
    active === 'All' ? '' : `?category=${encodeURIComponent(active)}`;
  const { data, error, retry } = useApi(`/api/products${query}`);

  const options = ['All', ...(data?.facets.categories ?? [])];
  const visible = data?.items.slice(0, 4) ?? [];

  return (
    <section
      aria-labelledby="category-heading"
      className="container-page py-16 md:py-24"
    >
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
        <div className="min-w-0 lg:col-span-3">
          <h2 id="category-heading" className="font-display text-h3">
            Shop by category
          </h2>

          <ul className="-mx-5 mt-4 flex gap-6 overflow-x-auto px-5 md:-mx-8 md:px-8 lg:mx-0 lg:mt-6 lg:flex-col lg:gap-1 lg:overflow-visible lg:px-0">
            {options.map((option) => {
              const isActive = option === active;
              return (
                <li key={option} className="shrink-0">
                  <button
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setActive(option)}
                    className={[
                      'h-11 whitespace-nowrap text-small transition-colors duration-(--duration-hover) ease-meridiem lg:h-9',
                      isActive
                        ? 'font-medium text-ink'
                        : 'text-umber hover:text-ink',
                    ].join(' ')}
                  >
                    {option}
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="mt-8 hidden lg:block">
            <TextLink as={Link} to="/shop">
              View all
            </TextLink>
          </div>
        </div>

        <div className="min-w-0 lg:col-span-9">
          {error ? (
            <ErrorNotice error={error} onRetry={retry} />
          ) : !data ? (
            <ProductGridSkeleton
              count={4}
              className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4 lg:gap-x-6"
            />
          ) : visible.length > 0 ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4 lg:gap-x-6">
              {visible.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          ) : (
            <p className="text-body text-umber">
              Nothing in this category yet.
            </p>
          )}

          <div className="mt-8 lg:hidden">
            <TextLink as={Link} to="/shop">
              View all
            </TextLink>
          </div>
        </div>
      </div>
    </section>
  );
}
