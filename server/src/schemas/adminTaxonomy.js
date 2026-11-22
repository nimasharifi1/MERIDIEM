import { z } from 'zod';

const name = z.string().trim().min(1, 'Required.').max(80);
const slug = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Required.')
  .max(80)
  .regex(
    /^[a-z0-9]+(-[a-z0-9]+)*$/,
    'Use lowercase letters, numbers and single hyphens.',
  );
const sortOrder = z.number().int().min(0).max(10_000);
// Empty, a local path, or https. Never javascript:, data: or "//host".
const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .refine(
    (value) => value === '' || /^(\/(?!\/)|https:\/\/)/.test(value),
    'Use a path like /images/collections/dawn.jpg or an https:// address.',
  );

// Create: only the essentials are required. Update: everything is optional.
// (Defaults live in the database, so the schemas stay free of .default().)
const category = z.object({
  department: z.enum(['women', 'men']),
  name,
  slug,
  sortOrder,
});
export const categoryCreate = category.partial({ slug: true, sortOrder: true });
export const categoryUpdate = category.partial();

const collection = z.object({
  name,
  slug,
  tagline: z.string().trim().max(200),
  description: z.string().trim().max(1000),
  imageUrl: optionalUrl,
  sortOrder,
});
export const collectionCreate = collection.partial({
  slug: true,
  tagline: true,
  description: true,
  imageUrl: true,
  sortOrder: true,
});
export const collectionUpdate = collection.partial();

const color = z.object({
  name: z.string().trim().min(1, 'Required.').max(40),
  hex: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Use a color like #1A1816.'),
});
export const colorCreate = color;
export const colorUpdate = color.partial();
