// Store-wide constants. One place to change the currency or the shipping threshold.

export const BRAND_NAME = 'Meridiem';

// Shown on the contact, privacy and returns pages. Replace with your real address.
// (.example is a reserved domain: it can never belong to someone else.)
export const CONTACT_EMAIL = 'hello@meridiem.example';

export const CURRENCY = 'USD';

// Money is always stored and calculated in integer cents.
export const FREE_SHIPPING_THRESHOLD_CENTS = 15000;

export const NAV_LINKS = [
  { label: 'New in', to: '/shop/new' },
  { label: 'Women', to: '/shop/women' },
  { label: 'Men', to: '/shop/men' },
  { label: 'Collections', to: '/collections' },
];
