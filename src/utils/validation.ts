import { z } from 'zod';

import { BadRequestError } from './errors';

/** zod's own wording ("Required", "Invalid input"), which means little to a shopper. */
const BUILT_IN = /^(Required|Invalid|Expected|String must|Number must|Array must|Unrecognized)/;

/** The first message we wrote ourselves for what is wrong, else `fallback`. */
export function issueMessage(error: z.ZodError, fallback: string): string {
  const own = error.issues.find((i) => !BUILT_IN.test(i.message));
  return own?.message ?? fallback;
}

export function parseOrThrow<S extends z.ZodTypeAny>(
  schema: S,
  value: unknown,
  fallback: string,
): z.output<S> {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new BadRequestError(
      issueMessage(parsed.error, fallback),
      parsed.error.flatten(),
    );
  }
  return parsed.data;
}

export const phoneSchema = z
  .string()
  .trim()
  .max(30, 'Enter a valid phone number')
  .refine((v) => {
    const digits = v.replace(/\D/g, '');
    return /^\+?[\d\s().-]+$/.test(v) && digits.length >= 8 && digits.length <= 15;
  }, 'Enter a valid phone number');

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password is too long')
  .refine((v) => new Set(v).size >= 4, 'Choose a password that is harder to guess');

/** A picture from the website's own `public` folder, or an uploaded one. */
export const imageSchema = z
  .string()
  .trim()
  .max(500)
  .regex(/^(https?:\/\/|\/(?![/\\]))\S+$/, 'Please add a picture');

export const videoSchema = z
  .string()
  .trim()
  .max(500)
  .regex(/^(https?:\/\/|\/(?![/\\]))\S+\.(mp4|webm)$/, 'Please add an MP4 or WebM video');

/** A page of the website, e.g. /shop?onSale=true. */
export const sitePathSchema = z
  .string()
  .trim()
  .max(300)
  .regex(/^\/(?![/\\])\S*$/, 'The link must be a page of the website, such as /shop');

/** Empty text is stored as null. */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Please use at most ${max} characters`)
    .nullable()
    .transform((v) => v || null);

/** A whole address on another website. */
export const webLinkSchema = z
  .string()
  .trim()
  .max(1000, 'This link is too long')
  .regex(/^https?:\/\/[^\s/]+\.\S+$/i, 'Paste the whole link, starting with https://');

export const idParamSchema = z.object({ id: z.string().cuid() });

export const pageQuery = {
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((v) => v || undefined),
};
