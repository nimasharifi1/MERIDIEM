// Turns the Shop page's filters (see lib/filters.js) into a /api/products URL.
// The filters hold whole dollars; the API takes cents.
export function productsPath(scope, filters) {
  const params = new URLSearchParams();

  if (scope === 'women' || scope === 'men') params.set('department', scope);
  if (scope === 'new') params.set('isNew', '1');
  if (filters.q) params.set('q', filters.q);
  if (filters.category.length)
    params.set('category', filters.category.join(','));
  if (filters.size.length) params.set('size', filters.size.join(','));
  if (filters.color.length) params.set('color', filters.color.join(','));
  if (filters.min != null) params.set('minPrice', String(filters.min * 100));
  if (filters.max != null) params.set('maxPrice', String(filters.max * 100));
  params.set('sort', filters.sort);
  params.set('page', String(filters.page));

  return `/api/products?${params}`;
}
