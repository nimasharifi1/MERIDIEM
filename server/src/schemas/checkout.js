import { z } from 'zod';

const text = (max) => z.string().trim().max(max);

// Flat on purpose: the field names match the form inputs, so server messages
// land under the right input. Prices are NOT accepted: the server calculates them.
export const placeOrderBody = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Enter a valid email address.')
    .max(254),
  fullName: text(80).min(1, 'Enter a name.'),
  line1: text(120).min(1, 'Enter an address.'),
  line2: text(120).default(''),
  city: text(80).min(1, 'Enter a city.'),
  region: text(80).default(''),
  postalCode: text(20).min(1, 'Enter a postal code.'),
  country: text(60).min(1, 'Enter a country.'),
  phone: text(30).default(''),
  deliveryMethodId: z.number().int().positive(),
  // Read only by the development simulator; a real provider will not use it.
  paymentOutcome: z.enum(['approved', 'declined']).default('approved'),
});

export const orderParam = z.object({
  orderNumber: z.string().trim().toUpperCase().max(20),
});

// Guests prove they own an order with the token they got when placing it.
export const paymentBody = z.object({ token: z.string().max(100).optional() });
