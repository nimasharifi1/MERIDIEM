import { CURRENCY } from '@/config';

const whole = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: CURRENCY,
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const withCents = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: CURRENCY,
});

/** 89500 → "$895", 4950 → "$49.50" */
export function formatPrice(cents) {
  return cents % 100 === 0
    ? whole.format(cents / 100)
    : withCents.format(cents / 100);
}
