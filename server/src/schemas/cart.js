import { z } from 'zod';

import { MAX_LINE_QTY } from '../services/cart.js';

const tooMany = `You can order up to ${MAX_LINE_QTY} of each item.`;
const quantity = z.number().int().min(1).max(MAX_LINE_QTY, tooMany);

export const variantParam = z.object({
  variantId: z.coerce.number().int().positive(),
});

// Only ids and counts come from the client. Anything else in the body (a price, say) is dropped.
export const addBody = z.object({
  variantId: z.number().int().positive(),
  quantity: quantity.default(1),
});

export const quantityBody = z.object({ quantity });

export const discountBody = z.object({
  code: z.string().trim().min(1, 'Enter a code.').max(40),
});
