// Development catalog data. Loaded into the database by seed.js.
// Descriptions, materials and care texts are placeholders until real copy exists.

export const SIZES = ['XS', 'S', 'M', 'L', 'XL'];

export const DEPARTMENTS = ['women', 'men'];

export const CATEGORY_NAMES = [
  'Outerwear',
  'Tailoring',
  'Knitwear',
  'Shirts',
  'Trousers',
];

// `code` is used to build readable SKUs, e.g. MER-001-BON-M.
export const COLORS = {
  ivory: { name: 'Ivory', hex: '#F5F1EA', code: 'IVO' },
  bone: { name: 'Bone', hex: '#E8E1D5', code: 'BON' },
  stone: { name: 'Stone', hex: '#B8AFA0', code: 'STO' },
  clay: { name: 'Clay', hex: '#8C6F5A', code: 'CLA' },
  umber: { name: 'Umber', hex: '#6F675D', code: 'UMB' },
  ink: { name: 'Ink', hex: '#1A1816', code: 'INK' },
};

const DETAILS = {
  Outerwear: {
    description:
      'A considered outer layer cut with room to move over knitwear. Fully lined, with clean seams and discreet hardware.',
    material: '100% virgin wool. Lining: 100% cupro.',
    care: 'Dry clean only. Store on a wide hanger. Brush gently to refresh the nap.',
  },
  Tailoring: {
    description:
      'Soft-shouldered tailoring in a lightweight wool, cut close without restricting movement.',
    material: '98% wool, 2% elastane. Lining: 100% viscose.',
    care: 'Dry clean only. Steam to remove creases.',
  },
  Knitwear: {
    description:
      'Fine-gauge knitwear that layers easily and holds its shape wash after wash.',
    material: '100% extra-fine merino wool.',
    care: 'Hand wash cold and dry flat. Do not tumble dry.',
  },
  Shirts: {
    description:
      'A relaxed, breathable shirt with a soft collar and a slightly dropped shoulder.',
    material: '100% organic cotton.',
    care: 'Machine wash cold, gentle cycle. Line dry. Iron warm.',
  },
  Trousers: {
    description:
      'A straight, high-rise trouser with a clean front and a soft drape.',
    material: '100% wool.',
    care: 'Dry clean only. Press with a cloth.',
  },
};

function item(
  id,
  slug,
  name,
  category,
  department,
  priceCents,
  colors,
  extra = {},
) {
  return {
    id,
    slug,
    name,
    category,
    department,
    priceCents,
    compareAtCents: null,
    isNew: false,
    colors, // keys of COLORS; the order matters for the simulated stock
    ...DETAILS[category],
    ...extra,
  };
}

export const PRODUCTS = [
  item(
    1,
    'oversized-wool-coat',
    'Oversized Wool Coat',
    'Outerwear',
    'women',
    89500,
    ['bone', 'ink'],
    { isNew: true },
  ),
  item(
    2,
    'double-faced-jacket',
    'Double-Faced Jacket',
    'Outerwear',
    'men',
    69500,
    ['ink', 'umber'],
    { isNew: true },
  ),
  item(
    3,
    'silk-relaxed-shirt',
    'Silk Relaxed Shirt',
    'Shirts',
    'women',
    32500,
    ['ivory', 'stone'],
    {
      isNew: true,
      material: '100% mulberry silk.',
      care: 'Hand wash cold or dry clean. Hang to dry.',
    },
  ),
  item(4, 'lightweight-knit', 'Lightweight Knit', 'Knitwear', 'men', 29500, [
    'ink',
    'stone',
    'clay',
  ]),
  item(
    5,
    'pleated-wool-trouser',
    'Pleated Wool Trouser',
    'Trousers',
    'women',
    24500,
    ['ink', 'bone'],
    { isNew: true },
  ),
  item(
    6,
    'linen-overshirt',
    'Linen Overshirt',
    'Shirts',
    'men',
    22500,
    ['stone', 'clay'],
    {
      material: '100% European linen.',
      care: 'Machine wash cold, gentle cycle. Line dry. Iron while damp.',
    },
  ),
  item(
    7,
    'structured-blazer',
    'Structured Blazer',
    'Tailoring',
    'women',
    49500,
    ['ink', 'bone'],
    { isNew: true },
  ),
  item(
    8,
    'straight-tailored-trouser',
    'Straight Tailored Trouser',
    'Trousers',
    'men',
    21500,
    ['umber', 'ink'],
  ),
  item(9, 'merino-crew', 'Merino Crew', 'Knitwear', 'women', 27500, [
    'clay',
    'ivory',
  ]),
  item(
    10,
    'belted-trench',
    'Belted Trench',
    'Outerwear',
    'women',
    75500,
    ['stone', 'ink'],
    {
      compareAtCents: 94500,
      material: '100% cotton gabardine. Lining: 100% cotton.',
      care: 'Dry clean only. Store on a wide hanger.',
    },
  ),
  item(
    11,
    'wool-suit-jacket',
    'Wool Suit Jacket',
    'Tailoring',
    'men',
    59500,
    ['ink', 'umber'],
    { isNew: true },
  ),
  item(
    12,
    'cashmere-cardigan',
    'Cashmere Cardigan',
    'Knitwear',
    'women',
    41500,
    ['bone', 'stone'],
    {
      isNew: true,
      material: '100% Grade-A cashmere.',
      care: 'Hand wash cold with wool detergent. Dry flat.',
    },
  ),
  item(13, 'poplin-shirt', 'Poplin Shirt', 'Shirts', 'women', 19500, [
    'ivory',
    'stone',
  ]),
  item(
    14,
    'wide-leg-linen-trouser',
    'Wide-Leg Linen Trouser',
    'Trousers',
    'women',
    23500,
    ['stone', 'ink'],
    {
      material: '100% European linen.',
      care: 'Machine wash cold, gentle cycle. Line dry. Iron while damp.',
    },
  ),
  item(
    15,
    'quilted-liner-jacket',
    'Quilted Liner Jacket',
    'Outerwear',
    'men',
    54500,
    ['umber', 'ink'],
    {
      material: 'Shell: 100% recycled nylon. Fill: 100% recycled polyester.',
      care: 'Machine wash cold, gentle cycle. Tumble dry low.',
    },
  ),
  item(16, 'oxford-shirt', 'Oxford Shirt', 'Shirts', 'men', 18500, [
    'ivory',
    'stone',
  ]),
  item(
    17,
    'ribbed-wool-sweater',
    'Ribbed Wool Sweater',
    'Knitwear',
    'men',
    31500,
    ['clay', 'ink'],
    {
      compareAtCents: 37500,
    },
  ),
  item(
    18,
    'tailored-wool-waistcoat',
    'Tailored Wool Waistcoat',
    'Tailoring',
    'women',
    36500,
    ['ink', 'bone'],
    { isNew: true },
  ),
  item(
    19,
    'relaxed-chino',
    'Relaxed Chino',
    'Trousers',
    'men',
    17500,
    ['stone', 'umber'],
    {
      material: '100% cotton twill.',
      care: 'Machine wash cold. Tumble dry low. Iron warm.',
    },
  ),
  item(
    20,
    'wool-overcoat',
    'Wool Overcoat',
    'Outerwear',
    'men',
    82500,
    ['ink', 'umber'],
    { isNew: true },
  ),
];

export const COLLECTIONS = [
  {
    slug: 'dawn',
    name: 'Dawn',
    tagline: 'Soft layers for early light.',
    description:
      'Light fabrics and pale tones for the first hours of the day: silk, linen, fine knits and crisp cotton.',
    imageUrl: '/images/collections/dawn.jpg',
    productIds: [3, 6, 9, 12, 13, 14, 16],
  },
  {
    slug: 'meridiem',
    name: 'Meridiem',
    tagline: 'Clean cuts for the middle of the day.',
    description:
      'Tailoring and trousers made to look composed from morning meetings to a late lunch.',
    imageUrl: '/images/collections/meridiem.jpg',
    productIds: [5, 7, 8, 11, 18, 19],
  },
  {
    slug: 'dusk',
    name: 'Dusk',
    tagline: 'Deep tones and heavier cloth for evening.',
    description:
      'Coats, jackets and dense knitwear in ink, umber and clay, for the cooler end of the day.',
    imageUrl: '/images/collections/dusk.jpg',
    productIds: [1, 2, 4, 10, 15, 17, 20],
  },
];

// Hand-picked until real orders exist; best sellers are marked is_featured.
export const BEST_SELLER_IDS = [1, 3, 7, 9, 4, 12];

export const DELIVERY_METHODS = [
  {
    name: 'Standard',
    priceCents: 800,
    freeOverCents: 15000,
    minDays: 3,
    maxDays: 5,
  },
  {
    name: 'Express',
    priceCents: 2000,
    freeOverCents: null,
    minDays: 1,
    maxDays: 2,
  },
];

// DEMO codes for testing the cart in Phase 5. The seed never runs in production.
export const DISCOUNT_CODES = [
  { code: 'WELCOME10', type: 'percent', value: 10, minSubtotalCents: 0 },
  { code: 'SAVE20', type: 'fixed', value: 2000, minSubtotalCents: 10000 },
];

/*
  TEMPORARY demo stock, ported from the frontend simulation so the site looks the
  same after the switch to the database. Real stock is edited in the admin (Phase 6).
  Deterministic: the same product, color and size always give the same number.
*/
export function simulatedStock(productId, colorIndex, sizeIndex) {
  const n = (productId * 31 + colorIndex * 17 + sizeIndex * 7) % 10;
  if (n === 0) return 0; // sold out
  if (n <= 2) return n + 1; // low stock: 2 or 3 left
  return 12;
}
