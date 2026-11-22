import { z } from 'zod';

export const STATUSES = [
  'pending',
  'paid',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
  'refunded',
];

const paging = {
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
};

export const adminOrderQuery = z.object({
  ...paging,
  status: z.enum(STATUSES).optional(),
  payment: z.enum(['unpaid', 'paid', 'failed', 'refunded']).optional(),
  sort: z
    .enum(['newest', 'oldest', 'total_desc', 'total_asc'])
    .default('newest'),
});

export const adminCustomerQuery = z.object({
  ...paging,
  sort: z.enum(['newest', 'name', 'spent']).default('newest'),
});

export const orderNumberParam = z.object({
  orderNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^MER-[A-Z0-9]{8}$/, 'Not an order number.'),
});

export const statusBody = z.object({ status: z.enum(STATUSES) });
