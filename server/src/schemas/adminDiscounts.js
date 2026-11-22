import { z } from 'zod';

// Always stored as a full ISO timestamp ("2030-01-31T23:59:59.999Z"): the checkout compares these as text.
const when = z
  .string()
  .datetime()
  .transform((value) => new Date(value).toISOString());

const base = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(3, 'Use at least 3 characters.')
    .max(30)
    .regex(/^[A-Z0-9_-]+$/, 'Letters, numbers, hyphen and underscore only.'),
  type: z.enum(['percent', 'fixed']),
  value: z.number().int().min(1).max(10_000_000), // percent, or cents for a fixed amount
  minSubtotalCents: z.number().int().min(0).max(100_000_000),
  maxUses: z.number().int().min(1).max(1_000_000).nullable(),
  startsAt: when.nullable(),
  expiresAt: when.nullable(),
  isActive: z.boolean(),
});

// Rules that need the final combination of fields (percent <= 100, dates in order) are checked in the service.
export const discountCreate = base.partial({
  minSubtotalCents: true,
  maxUses: true,
  startsAt: true,
  expiresAt: true,
  isActive: true,
});
export const discountUpdate = base.partial();
