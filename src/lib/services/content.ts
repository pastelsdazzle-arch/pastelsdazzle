import 'server-only';
import { unstable_cache, revalidateTag } from 'next/cache';
import { asc, count, desc, eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { products, reels, testimonials } from '@/db/schema';
import type { AdminIdentity } from '@/lib/auth/guard';
import { runAfter } from '@/lib/after';
import { ApiError, notFound } from '@/lib/http';
import { cloudinaryVideoDeliveryUrl, destroyImages, isAllowedImage, isAllowedVideo } from '@/lib/integrations/cloudinary';
import type { ReelInput, TestimonialInput } from '@/lib/validators/marketing';
import { audit } from './audit';

export const CONTENT_TAG = 'content';

function bustContent() {
  try {
    revalidateTag(CONTENT_TAG);
  } catch {
    /* outside a Next runtime */
  }
}

const badImage = (url: string) => new ApiError(422, 'Image must be uploaded through the admin uploader', 'invalid_image', { url });

/* ───────────────────────── public (cached) ───────────────────────── */

export interface PublicTestimonial {
  id: string;
  name: string;
  location: string;
  productName: string;
  quote: string;
  rating: number;
  imageUrl: string | null;
  isVerified: boolean;
}
export interface PublicReel {
  id: string;
  title: string;
  handle: string;
  durationLabel: string;
  viewsLabel: string;
  posterUrl: string;
  videoUrl: string | null;
  linkUrl: string | null;
  productSlug: string | null;
}

async function loadTestimonials(): Promise<PublicTestimonial[]> {
  const rows = await db
    .select()
    .from(testimonials)
    .where(eq(testimonials.isActive, true))
    .orderBy(asc(testimonials.sortOrder), desc(testimonials.createdAt))
    .limit(30);
  return rows.map((t) => ({
    id: t.id,
    name: t.name,
    location: t.location,
    productName: t.productName,
    quote: t.quote,
    rating: t.rating,
    imageUrl: t.imageUrl,
    isVerified: t.isVerified,
  }));
}

async function loadReels(): Promise<PublicReel[]> {
  const rows = await db
    .select({ r: reels, slug: products.slug, status: products.status })
    .from(reels)
    .leftJoin(products, eq(products.id, reels.productId))
    .where(eq(reels.isActive, true))
    .orderBy(asc(reels.sortOrder), desc(reels.createdAt))
    .limit(20);
  return rows.map(({ r, slug, status }) => ({
    id: r.id,
    title: r.title,
    handle: r.handle,
    durationLabel: r.durationLabel,
    viewsLabel: r.viewsLabel,
    posterUrl: r.posterUrl,
    videoUrl: r.videoUrl ? cloudinaryVideoDeliveryUrl(r.videoUrl) : null,
    linkUrl: r.linkUrl,
    productSlug: status === 'active' ? slug : null,
  }));
}

/** Cached for 10 minutes and invalidated by every admin write, so page views cost ~no DB time. */
export const getPublicTestimonials = unstable_cache(loadTestimonials, ['public-testimonials-v1'], { tags: [CONTENT_TAG], revalidate: 600 });
export const getPublicReels = unstable_cache(loadReels, ['public-reels-v1'], { tags: [CONTENT_TAG], revalidate: 600 });

/* ───────────────────────── testimonials (admin) ───────────────────────── */

function assertTestimonialImage(i: TestimonialInput) {
  if (i.imageUrl && !isAllowedImage(i.imageUrl, i.imagePublicId)) throw badImage(i.imageUrl);
}

export async function listAdminTestimonials() {
  return db.select().from(testimonials).orderBy(asc(testimonials.sortOrder), desc(testimonials.createdAt));
}

export async function createTestimonial(input: TestimonialInput, admin: AdminIdentity) {
  assertTestimonialImage(input);
  const [row] = await db
    .insert(testimonials)
    .values({ ...input, imageUrl: input.imageUrl || null, imagePublicId: input.imageUrl ? (input.imagePublicId ?? null) : null })
    .returning();
  await audit(admin, 'testimonial.create', 'testimonial', row.id, { name: row.name });
  bustContent();
  return row;
}

export async function updateTestimonial(id: string, input: TestimonialInput, admin: AdminIdentity) {
  assertTestimonialImage(input);
  const [cur] = await db.select().from(testimonials).where(eq(testimonials.id, id)).limit(1);
  if (!cur) throw notFound('Testimonial not found');
  const imageUrl = input.imageUrl || null;
  const [row] = await db
    .update(testimonials)
    .set({ ...input, imageUrl, imagePublicId: imageUrl ? (input.imagePublicId ?? null) : null, updatedAt: new Date() })
    .where(eq(testimonials.id, id))
    .returning();
  if (cur.imagePublicId && cur.imagePublicId !== row.imagePublicId) runAfter(() => destroyImages([cur.imagePublicId!]));
  await audit(admin, 'testimonial.update', 'testimonial', id, { name: row.name });
  bustContent();
  return row;
}

export async function deleteTestimonial(id: string, admin: AdminIdentity) {
  const [row] = await db.delete(testimonials).where(eq(testimonials.id, id)).returning();
  if (!row) throw notFound('Testimonial not found');
  if (row.imagePublicId) runAfter(() => destroyImages([row.imagePublicId!]));
  await audit(admin, 'testimonial.delete', 'testimonial', id, { name: row.name });
  bustContent();
}

/* ───────────────────────── reels (admin) ───────────────────────── */

function assertReelMedia(i: ReelInput) {
  if (!isAllowedImage(i.posterUrl, i.posterPublicId)) throw badImage(i.posterUrl);
  if (i.videoUrl && !isAllowedVideo(i.videoUrl, i.videoPublicId)) {
    throw new ApiError(422, 'Video must be uploaded through the admin uploader', 'invalid_video');
  }
}

export async function listAdminReels() {
  return db
    .select({ r: reels, productName: products.name })
    .from(reels)
    .leftJoin(products, eq(products.id, reels.productId))
    .orderBy(asc(reels.sortOrder), desc(reels.createdAt))
    .then((rows) => rows.map(({ r, productName }) => ({ ...r, productName })));
}

async function assertProduct(id?: string | null) {
  if (!id) return;
  const [p] = await db.select({ id: products.id }).from(products).where(eq(products.id, id)).limit(1);
  if (!p) throw new ApiError(422, 'Linked product does not exist', 'bad_request');
}

function reelValues(i: ReelInput) {
  return {
    ...i,
    posterPublicId: i.posterPublicId ?? null,
    videoUrl: i.videoUrl || null,
    videoPublicId: i.videoUrl ? (i.videoPublicId ?? null) : null,
    linkUrl: i.linkUrl || null,
    productId: i.productId || null,
  };
}

export async function createReel(input: ReelInput, admin: AdminIdentity) {
  assertReelMedia(input);
  await assertProduct(input.productId);
  const [{ n }] = await db.select({ n: count() }).from(reels);
  if (n >= 50) throw new ApiError(409, 'Reel limit reached (50). Delete an old reel first.', 'limit_reached');
  const [row] = await db.insert(reels).values(reelValues(input)).returning();
  await audit(admin, 'reel.create', 'reel', row.id, { title: row.title });
  bustContent();
  return row;
}

export async function updateReel(id: string, input: ReelInput, admin: AdminIdentity) {
  assertReelMedia(input);
  await assertProduct(input.productId);
  const [cur] = await db.select().from(reels).where(eq(reels.id, id)).limit(1);
  if (!cur) throw notFound('Reel not found');
  const [row] = await db.update(reels).set({ ...reelValues(input), updatedAt: new Date() }).where(eq(reels.id, id)).returning();
  const oldImg = cur.posterPublicId && cur.posterPublicId !== row.posterPublicId ? [cur.posterPublicId] : [];
  const oldVid = cur.videoPublicId && cur.videoPublicId !== row.videoPublicId ? [cur.videoPublicId] : [];
  if (oldImg.length) runAfter(() => destroyImages(oldImg));
  if (oldVid.length) runAfter(() => destroyImages(oldVid, 'video'));
  await audit(admin, 'reel.update', 'reel', id, { title: row.title });
  bustContent();
  return row;
}

export async function deleteReel(id: string, admin: AdminIdentity) {
  const [row] = await db.delete(reels).where(eq(reels.id, id)).returning();
  if (!row) throw notFound('Reel not found');
  if (row.posterPublicId) runAfter(() => destroyImages([row.posterPublicId!]));
  if (row.videoPublicId) runAfter(() => destroyImages([row.videoPublicId!], 'video'));
  await audit(admin, 'reel.delete', 'reel', id, { title: row.title });
  bustContent();
}
