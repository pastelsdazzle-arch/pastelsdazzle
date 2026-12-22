import 'server-only';
import { unstable_cache } from 'next/cache';
import { prisma } from '@/lib/db';
import { expireTag } from '@/lib/cache';
import type { AdminIdentity } from '@/lib/auth/guard';
import { runAfter } from '@/lib/after';
import { ApiError, notFound } from '@/lib/http';
import { cloudinaryVideoDeliveryUrl, destroyImages, isAllowedImage, isAllowedVideo } from '@/lib/integrations/cloudinary';
import type { ReelInput, TestimonialInput } from '@/lib/validators/marketing';
import { audit } from './audit';

export const CONTENT_TAG = 'content';

const bustContent = () => expireTag(CONTENT_TAG);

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
  const rows = await prisma.testimonial.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    take: 30,
  });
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
  const rows = await prisma.reel.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    take: 20,
    include: { product: { select: { slug: true, status: true } } },
  });
  return rows.map(({ product, ...r }) => ({
    id: r.id,
    title: r.title,
    handle: r.handle,
    durationLabel: r.durationLabel,
    viewsLabel: r.viewsLabel,
    posterUrl: r.posterUrl,
    videoUrl: r.videoUrl ? cloudinaryVideoDeliveryUrl(r.videoUrl) : null,
    linkUrl: r.linkUrl,
    productSlug: product?.status === 'active' ? product.slug : null,
  }));
}

/** Cached and invalidated by every admin write, so page views cost no DB time. Daily expiry is a safety net. */
export const getPublicTestimonials = unstable_cache(loadTestimonials, ['public-testimonials-v2'], { tags: [CONTENT_TAG], revalidate: 86_400 });
export const getPublicReels = unstable_cache(loadReels, ['public-reels-v2'], { tags: [CONTENT_TAG], revalidate: 86_400 });

/* ───────────────────────── testimonials (admin) ───────────────────────── */

function assertTestimonialImage(i: TestimonialInput) {
  if (i.imageUrl && !isAllowedImage(i.imageUrl, i.imagePublicId)) throw badImage(i.imageUrl);
}

export async function listAdminTestimonials() {
  return prisma.testimonial.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }] });
}

export async function createTestimonial(input: TestimonialInput, admin: AdminIdentity) {
  assertTestimonialImage(input);
  const row = await prisma.testimonial.create({
    data: { ...input, imageUrl: input.imageUrl || null, imagePublicId: input.imageUrl ? (input.imagePublicId ?? null) : null },
  });
  await audit(admin, 'testimonial.create', 'testimonial', row.id, { name: row.name });
  bustContent();
  return row;
}

export async function updateTestimonial(id: string, input: TestimonialInput, admin: AdminIdentity) {
  assertTestimonialImage(input);
  const cur = await prisma.testimonial.findUnique({ where: { id } });
  if (!cur) throw notFound('Testimonial not found');
  const imageUrl = input.imageUrl || null;
  const row = await prisma.testimonial.update({
    where: { id },
    data: { ...input, imageUrl, imagePublicId: imageUrl ? (input.imagePublicId ?? null) : null, updatedAt: new Date() },
  });
  if (cur.imagePublicId && cur.imagePublicId !== row.imagePublicId) runAfter(() => destroyImages([cur.imagePublicId!]));
  await audit(admin, 'testimonial.update', 'testimonial', id, { name: row.name });
  bustContent();
  return row;
}

export async function deleteTestimonial(id: string, admin: AdminIdentity) {
  const row = await prisma.testimonial.delete({ where: { id } }).catch(() => null);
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
  const rows = await prisma.reel.findMany({
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    include: { product: { select: { name: true } } },
  });
  return rows.map(({ product, ...r }) => ({ ...r, productName: product?.name ?? null }));
}

async function assertProduct(id?: string | null) {
  if (!id) return;
  const p = await prisma.product.findUnique({ where: { id }, select: { id: true } });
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
  const n = await prisma.reel.count();
  if (n >= 50) throw new ApiError(409, 'Reel limit reached (50). Delete an old reel first.', 'limit_reached');
  const row = await prisma.reel.create({ data: reelValues(input) });
  await audit(admin, 'reel.create', 'reel', row.id, { title: row.title });
  bustContent();
  return row;
}

export async function updateReel(id: string, input: ReelInput, admin: AdminIdentity) {
  assertReelMedia(input);
  await assertProduct(input.productId);
  const cur = await prisma.reel.findUnique({ where: { id } });
  if (!cur) throw notFound('Reel not found');
  const row = await prisma.reel.update({ where: { id }, data: { ...reelValues(input), updatedAt: new Date() } });
  const oldImg = cur.posterPublicId && cur.posterPublicId !== row.posterPublicId ? [cur.posterPublicId] : [];
  const oldVid = cur.videoPublicId && cur.videoPublicId !== row.videoPublicId ? [cur.videoPublicId] : [];
  if (oldImg.length) runAfter(() => destroyImages(oldImg));
  if (oldVid.length) runAfter(() => destroyImages(oldVid, 'video'));
  await audit(admin, 'reel.update', 'reel', id, { title: row.title });
  bustContent();
  return row;
}

export async function deleteReel(id: string, admin: AdminIdentity) {
  const row = await prisma.reel.delete({ where: { id } }).catch(() => null);
  if (!row) throw notFound('Reel not found');
  if (row.posterPublicId) runAfter(() => destroyImages([row.posterPublicId!]));
  if (row.videoPublicId) runAfter(() => destroyImages([row.videoPublicId!], 'video'));
  await audit(admin, 'reel.delete', 'reel', id, { title: row.title });
  bustContent();
}
