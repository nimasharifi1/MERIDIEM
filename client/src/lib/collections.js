import { products } from '@/data/products';
import { collections, BEST_SELLER_IDS } from '@/data/collections';

// Phase 3: these become GET /api/collections and GET /api/collections/:slug.

function byId(ids) {
  return ids
    .map((id) => products.find((product) => product.id === id))
    .filter(Boolean);
}

export function getCollections() {
  return collections;
}

/** One collection with its products, or undefined. */
export function getCollection(slug) {
  const collection = collections.find((item) => item.slug === slug);
  if (!collection) return undefined;
  return { ...collection, products: byId(collection.productIds) };
}

export function getBestSellers(limit = 4) {
  return byId(BEST_SELLER_IDS).slice(0, limit);
}
