import { z } from 'zod';

const email = z
  .string()
  .trim()
  .toLowerCase()
  .email('Enter a valid email address.')
  .max(254);

export const newsletterBody = z.object({ email });

export const contactBody = z.object({
  name: z.string().trim().min(1, 'Please enter your name.').max(100),
  email,
  message: z
    .string()
    .trim()
    .min(10, 'Please write at least a few words.')
    .max(2000, 'Please keep it under 2000 characters.'),
  // A honeypot: people never see this field, bots fill it in.
  website: z.string().max(200).optional(),
});
