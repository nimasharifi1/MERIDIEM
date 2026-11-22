import { z } from 'zod';

// Query string for the admin product table. Every value is checked: a sort name picks
// from a fixed list in the service, and nothing here is ever pasted into SQL.
export const adminProductQuery = z.object({
  q: z.string().trim().max(100).optional(),
  department: z.enum(['women', 'men']).optional(),
  categoryId: z.coerce.number().int().positive().optional(),
  status: z.enum(['all', 'active', 'archived']).default('all'),
  stock: z.enum(['all', 'low', 'out']).default('all'),
  sort: z
    .enum(['newest', 'name', 'price_asc', 'price_desc', 'stock_asc'])
    .default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});
