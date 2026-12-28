import { z } from 'zod';
import { PRODUCT_STATUSES } from '@/lib/constants';
import { emptyToUndef, imageRef, pageQuery, trimmed, uuid } from './common';

const slug = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens')
  .max(80);

export const variantInput = z.object({
  id: uuid.optional(),
  colorName: trimmed(60, 1),
  colorHex: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, 'Use a #RRGGBB colour'),
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9][A-Z0-9_-]{1,39}$/, 'Product code: 2 to 40 letters, numbers or dashes'),
  stock: z.number().int().min(0).max(1_000_000),
  /** Stock the form was loaded with; when present, edits are applied as a delta (race-safe). */
  baseStock: z.number().int().min(0).max(1_000_000).optional(),
  isActive: z.boolean().default(true),
});

/** Most photos in one group: the shared ones, or the ones of a single colour. */
export const MAX_PHOTOS = 10;

/** variantIndex: place in the variants list of the colour this photo shows; empty = shown for every colour. */
const productImage = imageRef.extend({ variantIndex: z.number().int().min(0).max(29).nullish() });

export const productInput = z
  .object({
    name: trimmed(140, 2),
    slug: slug.optional(),
    subtitle: trimmed(200).default(''),
    description: trimmed(5000).default(''),
    /** minor units (paise) */
    price: z.number().int().min(0).max(100_000_000),
    compareAtPrice: z.number().int().min(0).max(100_000_000).default(0),
    badge: z.preprocess(emptyToUndef, trimmed(30).optional()).nullish(),
    categoryId: uuid.nullable().default(null),
    material: trimmed(200).default(''),
    dimensions: trimmed(100).default(''),
    weight: trimmed(50).default(''),
    /** Packed weight for the shipping charge; 0 = not filled in. */
    weightGrams: z.number().int().min(0).max(100_000).default(0),
    careInstructions: z.array(trimmed(300, 1)).max(20).default([]),
    highlights: z.array(trimmed(300, 1)).max(20).default([]),
    rating: z.number().min(0).max(5).default(0),
    reviewCount: z.number().int().min(0).max(1_000_000).default(0),
    featured: z.boolean().default(false),
    status: z.enum(PRODUCT_STATUSES).default('draft'),
    images: z.array(productImage).max(150).default([]),
    variants: z.array(variantInput).max(30).default([]),
  })
  .superRefine((p, ctx) => {
    if (p.compareAtPrice !== 0 && p.compareAtPrice < p.price) {
      ctx.addIssue({ code: 'custom', path: ['compareAtPrice'], message: 'The original price must be higher than the selling price' });
    }
    const perColour = new Map<number | null, number>();
    for (const i of p.images) perColour.set(i.variantIndex ?? null, (perColour.get(i.variantIndex ?? null) ?? 0) + 1);
    if ([...perColour.values()].some((n) => n > MAX_PHOTOS)) {
      ctx.addIssue({ code: 'custom', path: ['images'], message: `Use up to ${MAX_PHOTOS} photos for each colour` });
    }
    if ([...perColour.keys()].some((i) => i !== null && i >= p.variants.length)) {
      ctx.addIssue({ code: 'custom', path: ['images'], message: 'A photo belongs to a colour that is not in the list' });
    }
    const skus = p.variants.map((v) => v.sku);
    if (new Set(skus).size !== skus.length) {
      ctx.addIssue({ code: 'custom', path: ['variants'], message: 'Each colour needs its own product code' });
    }
    if (p.status === 'active' && !p.variants.some((v) => v.isActive)) {
      ctx.addIssue({ code: 'custom', path: ['variants'], message: 'Put at least one colour on sale before showing this in the shop' });
    }
  });
export type ProductInput = z.infer<typeof productInput>;

export const productListQuery = z.object({
  ...pageQuery,
  q: z.string().trim().max(100).optional(),
  categoryId: uuid.optional(),
  status: z.enum(PRODUCT_STATUSES).optional(),
  stock: z.enum(['low', 'out']).optional(),
  sort: z.enum(['newest', 'name', 'price-asc', 'price-desc']).default('newest'),
});

export const bulkProductsInput = z.object({
  ids: z.array(uuid).min(1).max(100),
  action: z.enum(['activate', 'draft', 'archive', 'delete']),
});

export const categoryInput = z.object({
  name: trimmed(80, 2),
  slug: slug.optional(),
  description: trimmed(500).default(''),
  imageUrl: z.string().trim().max(500).nullish(),
  imagePublicId: z.string().trim().max(300).nullish(),
  sortOrder: z.number().int().min(0).max(10000).default(0),
  isActive: z.boolean().default(true),
});
export type CategoryInput = z.infer<typeof categoryInput>;

export const publicProductsQuery = z.object({
  category: z.string().trim().max(80).optional(),
  q: z.string().trim().max(80).optional(),
  sort: z.enum(['featured', 'price-asc', 'price-desc', 'rating']).default('featured'),
  limit: z.coerce.number().int().min(1).max(60).default(24),
  offset: z.coerce.number().int().min(0).max(5000).default(0),
});
