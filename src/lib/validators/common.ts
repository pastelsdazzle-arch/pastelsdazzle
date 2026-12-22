import { z } from 'zod';

export const uuid = z.string().uuid();
export const trimmed = (max: number, min = 0) => z.string().trim().min(min).max(max);
export const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, 'Invalid email address');
/** Indian mobile number; normalised to 10 digits (strips +91 / spaces / dashes). */
export const phone = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, '').replace(/^(\+91|91|0)(?=\d{10}$)/, ''))
  .refine((v) => /^[6-9]\d{9}$/.test(v), 'Enter a valid 10-digit mobile number');
export const pincode = z
  .string()
  .trim()
  .regex(/^[1-9]\d{5}$/, 'Enter a valid 6-digit pincode');
export const emptyToUndef = (v: unknown) => (v === '' || v === null ? undefined : v);
/** Email that may be left blank (guest checkout). */
export const optionalEmail = z.preprocess((v) => emptyToUndef(typeof v === 'string' ? v.trim() : v), email.optional());
export const imageRef = z.object({
  id: uuid.optional(),
  url: z.string().trim().min(1).max(500),
  publicId: z.string().trim().max(300).nullish(),
  alt: trimmed(200).default(''),
  width: z.number().int().positive().max(20000).nullish(),
  height: z.number().int().positive().max(20000).nullish(),
});
export const pageQuery = {
  page: z.coerce.number().int().min(1).max(100000).default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(20),
};
