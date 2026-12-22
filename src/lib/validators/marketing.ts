import { z } from 'zod';
import { COUPON_TYPES } from '@/lib/constants';
import { emptyToUndef, optionalEmail, pageQuery, phone, trimmed, uuid } from './common';

export const couponCode = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9][A-Z0-9_-]{2,29}$/, 'Code: 3–30 chars, letters/numbers/-/_');

const dateOrNull = z.preprocess(
  (v) => (v === '' || v === undefined ? null : v),
  z.coerce.date().nullable()
);

export const couponInput = z
  .object({
    code: couponCode,
    description: trimmed(200).default(''),
    type: z.enum(COUPON_TYPES),
    /** percent: 1–100; fixed: paise */
    value: z.number().int().min(1).max(100_000_000),
    maxDiscount: z.number().int().min(0).max(100_000_000).default(0),
    minSubtotal: z.number().int().min(0).max(100_000_000).default(0),
    freeShipping: z.boolean().default(false),
    usageLimit: z.number().int().min(0).max(10_000_000).default(0),
    perCustomerLimit: z.number().int().min(0).max(1000).default(0),
    startsAt: dateOrNull.default(null),
    expiresAt: dateOrNull.default(null),
    isActive: z.boolean().default(true),
  })
  .superRefine((c, ctx) => {
    if (c.type === 'percent' && c.value > 100) {
      ctx.addIssue({ code: 'custom', path: ['value'], message: 'Percentage must be between 1 and 100' });
    }
    if (c.startsAt && c.expiresAt && c.expiresAt <= c.startsAt) {
      ctx.addIssue({ code: 'custom', path: ['expiresAt'], message: 'Expiry must be after the start date' });
    }
  });
export type CouponInput = z.infer<typeof couponInput>;

export const couponListQuery = z.object({
  ...pageQuery,
  q: z.string().trim().max(60).optional(),
  status: z.enum(['active', 'inactive', 'expired']).optional(),
});

export const couponPreviewInput = z.object({
  code: couponCode,
  items: z
    .array(z.object({ variantId: uuid, quantity: z.number().int().min(1).max(10) }))
    .min(1)
    .max(20),
  email: optionalEmail,
  /** Ignored until it is a complete number, so a half-filled form can still preview a coupon. */
  phone: z.preprocess(emptyToUndef, phone.optional()).catch(undefined),
});

const nullableImage = {
  imageUrl: z.string().trim().max(500).nullish(),
  imagePublicId: z.string().trim().max(300).nullish(),
};

export const testimonialInput = z.object({
  name: trimmed(80, 2),
  location: trimmed(80).default(''),
  productName: trimmed(120).default(''),
  quote: trimmed(600, 10),
  rating: z.number().int().min(1).max(5).default(5),
  ...nullableImage,
  isVerified: z.boolean().default(true),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(10000).default(0),
});
export type TestimonialInput = z.infer<typeof testimonialInput>;

const optionalHttpUrl = z.preprocess(
  emptyToUndef,
  z
    .string()
    .trim()
    .max(500)
    .refine((v) => /^https:\/\//i.test(v), 'Must be an https:// link')
    .optional()
);

export const reelInput = z
  .object({
    title: trimmed(120, 2),
    handle: trimmed(60).default(''),
    durationLabel: trimmed(10).default(''),
    viewsLabel: trimmed(20).default(''),
    posterUrl: z.string().trim().min(1).max(500),
    posterPublicId: z.string().trim().max(300).nullish(),
    videoUrl: z.string().trim().max(500).nullish(),
    videoPublicId: z.string().trim().max(300).nullish(),
    linkUrl: optionalHttpUrl.nullish(),
    productId: uuid.nullish(),
    isActive: z.boolean().default(true),
    sortOrder: z.number().int().min(0).max(10000).default(0),
  })
  .refine((r) => !r.videoUrl === !r.videoPublicId, {
    path: ['videoUrl'],
    message: 'Video must be uploaded through the admin uploader',
  });
export type ReelInput = z.infer<typeof reelInput>;
