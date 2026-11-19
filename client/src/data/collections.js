// TEMPORARY: collection membership and best sellers.
// Phase 3 replaces this with the `collections` table and products.collection_id,
// and best sellers become a query over real order items (Phase 5).
//
// To show real photos, put files in client/public/images/collections/
// (dawn.jpg, meridiem.jpg, dusk.jpg). Without them a tonal panel is shown.

export const collections = [
  {
    slug: 'dawn',
    name: 'Dawn',
    tagline: 'Soft layers for early light.',
    description:
      'Light fabrics and pale tones for the first hours of the day: silk, linen, fine knits and crisp cotton.',
    image: '/images/collections/dawn.jpg',
    productIds: [3, 6, 9, 12, 13, 14, 16],
  },
  {
    slug: 'meridiem',
    name: 'Meridiem',
    tagline: 'Clean cuts for the middle of the day.',
    description:
      'Tailoring and trousers made to look composed from morning meetings to a late lunch.',
    image: '/images/collections/meridiem.jpg',
    productIds: [5, 7, 8, 11, 18, 19],
  },
  {
    slug: 'dusk',
    name: 'Dusk',
    tagline: 'Deep tones and heavier cloth for evening.',
    description:
      'Coats, jackets and dense knitwear in ink, umber and clay, for the cooler end of the day.',
    image: '/images/collections/dusk.jpg',
    productIds: [1, 2, 4, 10, 15, 17, 20],
  },
];

export const BEST_SELLER_IDS = [1, 3, 7, 9, 4, 12];
