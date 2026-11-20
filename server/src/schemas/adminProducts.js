import { z } from 'zod';

const text = (max) => z.string().trim().max(max);
const id = z.number().int().positive();
const money = z.number().int().min(0).max(100_000_000); // cents

export const variantInput = z.object({
  colorId: id,
  size: z.string().trim().min(1).max(10),
  stock: z.number().int().min(0).max(100_000),
});

export const stockInput = z.object({ stock: variantInput.shape.stock });

export const imageInput = z.object({
  // A local path ("/uploads/x.jpg") or an https address. Never javascript:, data: or "//host".
  url: z
    .string()
    .trim()
    .max(500)
    .regex(
      /^(\/(?!\/)|https:\/\/)/,
      'Use a path like /uploads/photo.jpg or an https:// address.',
    ),
  alt: text(200).default(''),
  colorId: id.nullable().default(null),
});

// Unknown keys (id, role, ...) are dropped by zod, so they can never reach the database.
const fields = z.object({
  name: z.string().trim().min(1).max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .max(120)
    .regex(
      /^[a-z0-9]+(-[a-z0-9]+)*$/,
      'Use lowercase letters, numbers and single hyphens.',
    ),
  description: text(2000),
  department: z.enum(['women', 'men']),
  categoryId: id,
  collectionId: id.nullable(),
  priceCents: money,
  compareAtCents: money.nullable(),
  material: text(500),
  care: text(500),
  sizeGuide: z.enum(['tops', 'bottoms', 'one_size']),
  isNew: z.boolean(),
  isFeatured: z.boolean(),
  isActive: z.boolean(),
});

export const productCreate = fields
  .partial({
    slug: true,
    description: true,
    collectionId: true,
    compareAtCents: true,
    material: true,
    care: true,
    sizeGuide: true,
    isNew: true,
    isFeatured: true,
    isActive: true,
  })
  .extend({ variants: z.array(variantInput).max(100).default([]) });

export const productUpdate = fields.partial();
