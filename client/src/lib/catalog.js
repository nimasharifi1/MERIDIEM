import { products, CATEGORIES, SIZE_ORDER } from '@/data/products';

// In Phase 3 the body of getCatalog() becomes a fetch to GET /api/products,
// returning this same shape. The pages that call it will not change.

export const PAGE_SIZE = 12;

const sorters = {
  featured: (a, b) => a.id - b.id,
  newest: (a, b) => Number(b.isNew) - Number(a.isNew) || b.id - a.id,
  'price-asc': (a, b) => a.priceCents - b.priceCents,
  'price-desc': (a, b) => b.priceCents - a.priceCents,
};

function inScope(product, scope) {
  if (scope === 'women' || scope === 'men') return product.department === scope;
  if (scope === 'new') return product.isNew;
  return true; // 'all' and 'search'
}

function matchesQuery(product, query) {
  if (!query) return true;
  const haystack =
    `${product.name} ${product.category} ${product.material}`.toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => haystack.includes(word));
}

/**
 * scope:   'all' | 'new' | 'women' | 'men' | 'search'
 * filters: the object from parseFilters()
 *
 * Returns { items, total, page, pageCount, facets }.
 * `facets` lists the filter options available in this scope. They ignore the
 * other active filters on purpose, so options do not vanish as you click.
 */
export function getCatalog(scope, filters) {
  const scoped = products.filter(
    (p) => inScope(p, scope) && matchesQuery(p, filters.q),
  );

  const colorsByName = new Map();
  scoped.forEach((p) => p.colors.forEach((c) => colorsByName.set(c.name, c)));

  const facets = {
    categories: CATEGORIES.filter((c) => scoped.some((p) => p.category === c)),
    sizes: SIZE_ORDER.filter((s) => scoped.some((p) => p.sizes.includes(s))),
    colors: [...colorsByName.values()],
  };

  const matches = scoped.filter((p) => {
    if (filters.category.length && !filters.category.includes(p.category))
      return false;
    if (filters.size.length && !p.sizes.some((s) => filters.size.includes(s)))
      return false;
    if (
      filters.color.length &&
      !p.colors.some((c) => filters.color.includes(c.name))
    )
      return false;
    if (filters.min != null && p.priceCents < filters.min * 100) return false;
    if (filters.max != null && p.priceCents >= filters.max * 100) return false;
    return true;
  });

  const sorted = [...matches].sort(sorters[filters.sort] ?? sorters.featured);

  const total = sorted.length;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(filters.page, pageCount);
  const items = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return { items, total, page, pageCount, facets };
}

/** One product by slug, or undefined. Becomes GET /api/products/:slug in Phase 3. */
export function getProduct(slug) {
  return products.find((product) => product.slug === slug);
}

/**
 * Products to show under a product page. Same department ranks highest,
 * then same category, then everything else by id.
 */
export function getRelated(product, limit = 4) {
  const score = (p) =>
    (p.department === product.department ? 2 : 0) +
    (p.category === product.category ? 1 : 0);

  return products
    .filter((p) => p.id !== product.id)
    .sort((a, b) => score(b) - score(a) || a.id - b.id)
    .slice(0, limit);
}
