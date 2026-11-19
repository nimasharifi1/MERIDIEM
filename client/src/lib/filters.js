// Filter state lives in the URL query string, e.g.
//   /shop/women?category=Knitwear,Shirts&size=M&min=250&max=500&sort=price-asc&page=2
// This file converts between that URL and a plain filters object.

export const SORTS = [
  { value: 'featured', label: 'Featured' },
  { value: 'newest', label: 'Newest' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
];

// Prices in the URL are in whole dollars. `min` is inclusive and `max` is exclusive.
export const PRICE_RANGES = [
  { label: 'Any price', min: null, max: null },
  { label: 'Under $250', min: null, max: 250 },
  { label: '$250 to $500', min: 250, max: 500 },
  { label: '$500 and over', min: 500, max: null },
];

function readList(params, key) {
  return (params.get(key) ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
}

function readNumber(params, key) {
  const raw = params.get(key);
  if (raw === null || raw.trim() === '') return null;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

/** URLSearchParams → filters object. Invalid values fall back to defaults. */
export function parseFilters(params) {
  const sort = params.get('sort');
  return {
    q: (params.get('q') ?? '').trim(),
    category: readList(params, 'category'),
    size: readList(params, 'size'),
    color: readList(params, 'color'),
    min: readNumber(params, 'min'),
    max: readNumber(params, 'max'),
    sort: SORTS.some((option) => option.value === sort) ? sort : 'featured',
    page: Math.max(1, parseInt(params.get('page') ?? '1', 10) || 1),
  };
}

/** Filters object → URLSearchParams. Defaults are left out to keep URLs short. */
export function toSearchParams(filters) {
  const params = new URLSearchParams();
  if (filters.q) params.set('q', filters.q);
  if (filters.category?.length)
    params.set('category', filters.category.join(','));
  if (filters.size?.length) params.set('size', filters.size.join(','));
  if (filters.color?.length) params.set('color', filters.color.join(','));
  if (filters.min != null) params.set('min', String(filters.min));
  if (filters.max != null) params.set('max', String(filters.max));
  if (filters.sort && filters.sort !== 'featured')
    params.set('sort', filters.sort);
  if (filters.page > 1) params.set('page', String(filters.page));
  return params;
}

/** Human-readable label for the active price filter. */
export function priceLabel(min, max) {
  const preset = PRICE_RANGES.find(
    (range) => range.min === min && range.max === max,
  );
  if (preset) return preset.label;
  if (min != null && max != null) return `$${min} to $${max}`;
  if (min != null) return `$${min} and over`;
  return `Under $${max}`;
}
