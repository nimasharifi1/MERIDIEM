import { z } from 'zod';

// "Knitwear,Shirts" → ['Knitwear', 'Shirts']; missing → []
const list = z
  .string()
  .default('')
  .transform((value) =>
    value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
  );

// Query strings are always text, so numbers are coerced. Unknown parameters are ignored.
export const productQuery = z.object({
  department: z.enum(['women', 'men']).optional(),
  isNew: z
    .enum(['0', '1'])
    .default('0')
    .transform((value) => value === '1'),
  q: z.string().trim().max(100).default(''),
  category: list,
  size: list,
  color: list,
  minPrice: z.coerce.number().int().min(0).optional(), // cents, inclusive
  maxPrice: z.coerce.number().int().min(0).optional(), // cents, exclusive
  sort: z
    .enum(['featured', 'newest', 'price-asc', 'price-desc'])
    .default('featured'),
  page: z.coerce.number().int().min(1).default(1),
});
