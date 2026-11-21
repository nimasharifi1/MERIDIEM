import { z } from 'zod';

const text = (max) => z.string().trim().max(max);

export const idParam = z.object({ id: z.coerce.number().int().positive() });

// Only the name can be changed. Unknown keys (email, role, ...) are dropped by zod.
export const profileBody = z.object({
  name: z.string().trim().min(1, 'Enter your name.').max(80),
});

export const passwordBody = z.object({
  currentPassword: z.string().min(1, 'Enter your current password.').max(200),
  newPassword: z.string().min(8, 'Use at least 8 characters.').max(200),
});

export const addressBody = z.object({
  label: text(40).default(''),
  fullName: text(80).min(1, 'Enter a name.'),
  line1: text(120).min(1, 'Enter an address.'),
  line2: text(120).default(''),
  city: text(80).min(1, 'Enter a city.'),
  region: text(80).default(''),
  postalCode: text(20).min(1, 'Enter a postal code.'),
  country: text(60).min(1, 'Enter a country.'),
  phone: text(30).default(''),
  isDefault: z.boolean().default(false),
});
