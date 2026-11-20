import { z } from 'zod';

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter a valid email address.');

// Passwords are never trimmed. The 200 cap only stops absurdly large inputs.
export const registerBody = z.object({
  name: z.string().trim().min(1, 'Enter your name.').max(80),
  email,
  password: z.string().min(8, 'Use at least 8 characters.').max(200),
});

export const loginBody = z.object({
  email,
  password: z.string().min(1, 'Enter your password.').max(200),
});

// The store owner's account (from .env). Stricter than a customer's.
export const adminBody = z.object({
  email,
  password: z
    .string()
    .min(12, 'Use at least 12 characters.')
    .max(200)
    .refine(
      (value) => !value.startsWith('replace-with'),
      'This is still the placeholder from .env.example.',
    ),
});
