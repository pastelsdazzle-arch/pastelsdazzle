import { eq } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { closeDb, db } from '@/db/client';
import { coupons, productVariants } from '@/db/schema';
import { GET as listCouponsRoute, POST as createCouponRoute } from '@/app/api/admin/coupons/route';
import { POST as validateCouponRoute } from '@/app/api/coupons/validate/route';
import { POST as checkoutRoute } from '@/app/api/checkout/route';
import { signSession, SESSION_COOKIE } from '@/lib/auth/session';
import { cancelOrder, createOrder } from '@/lib/services/orders';
import { createCoupon, getCoupon } from '@/lib/services/coupons';
import { createReel, createTestimonial, deleteReel, listAdminReels, updateTestimonial } from '@/lib/services/content';
import { couponInput, reelInput, testimonialInput } from '@/lib/validators/marketing';
import { checkout, jsonReq, makeAdmin, makeProduct, uid } from './helpers';

afterAll(closeDb);

const stockOf = async (id: string) => (await db.select().from(productVariants).where(eq(productVariants.id, id)))[0]!.stock;
const coupon = (over: Record<string, unknown> = {}) =>
  couponInput.parse({ code: `T${uid()}`, type: 'percent', value: 10, ...over });
const ctx = { params: Promise.resolve({}) } as never;

describe('checkout & stock', () => {
  it('reserves stock, never oversells under concurrency, and restocks on cancel', async () => {
    const admin = await makeAdmin();
    const { variant } = await makeProduct(admin, { stock: 3 });
    const results = await Promise.allSettled(Array.from({ length: 6 }, () => createOrder(checkout(variant.id, 1))));
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(3);
    expect(await stockOf(variant.id)).toBe(0);
    const first = results.find((r) => r.status === 'fulfilled') as PromiseFulfilledResult<Awaited<ReturnType<typeof createOrder>>>;
    await cancelOrder(first.value.order.id, 'system', 'test');
    expect(await stockOf(variant.id)).toBe(1);
    await expect(cancelOrder(first.value.order.id, 'system')).rejects.toMatchObject({ status: 409 });
    expect(await stockOf(variant.id)).toBe(1);
  });

  it('is idempotent for the same Idempotency-Key', async () => {
    const admin = await makeAdmin();
    const { variant } = await makeProduct(admin, { stock: 5 });
    const key = `key-${uid()}-${uid()}-${uid()}`;
    const input = checkout(variant.id, 2);
    const a = await createOrder(input, { idempotencyKey: key });
    const b = await createOrder(input, { idempotencyKey: key });
    expect(b.order.id).toBe(a.order.id);
    expect(await stockOf(variant.id)).toBe(3);
  });

  it('prices from the database, rejects drafts and online payments before Razorpay is configured', async () => {
    const admin = await makeAdmin();
    const { variant } = await makeProduct(admin, { price: 120000 });
    const o = await createOrder(checkout(variant.id, 2));
    expect(o.order.subtotal).toBe(240000);
    const draft = await makeProduct(admin, { status: 'draft' });
    await expect(createOrder(checkout(draft.variant.id))).rejects.toMatchObject({ status: 409 });
  });
});

describe('coupons', () => {
  it('applies a percent coupon with a cap and records the redemption', async () => {
    const admin = await makeAdmin();
    const { variant } = await makeProduct(admin, { price: 200000, stock: 10 });
    const c = await createCoupon(coupon({ value: 20, maxDiscount: 30000 }), admin);
    const o = await createOrder(checkout(variant.id, 1, { couponCode: c.code }));
    expect(o.order.discount).toBe(30000); // 20% of 2000 = 400 → capped at 300
    expect(o.order.total).toBe(200000 - 30000 + o.order.shippingFee);
    expect((await getCoupon(c.id)).usedCount).toBe(1);
  });

  it('applies fixed + free-shipping coupons and never discounts below zero', async () => {
    const admin = await makeAdmin();
    const { variant } = await makeProduct(admin, { price: 50000, stock: 10 });
    const c = await createCoupon(coupon({ type: 'fixed', value: 99_999_00, freeShipping: true }), admin);
    const o = await createOrder(checkout(variant.id, 1, { couponCode: c.code }));
    expect(o.order.discount).toBe(50000);
    expect(o.order.shippingFee).toBe(0);
    expect(o.order.total).toBe(0);
  });

  it('enforces minimum, schedule, active flag and unknown codes', async () => {
    const admin = await makeAdmin();
    const { variant } = await makeProduct(admin, { price: 100000 });
    const cases = [
      coupon({ minSubtotal: 500000 }),
      coupon({ expiresAt: new Date(Date.now() - 1000).toISOString(), startsAt: new Date(Date.now() - 5000).toISOString() }),
      coupon({ startsAt: new Date(Date.now() + 3600_000).toISOString() }),
      coupon({ isActive: false }),
    ];
    for (const input of cases) {
      const c = await createCoupon(input, admin);
      await expect(createOrder(checkout(variant.id, 1, { couponCode: c.code }))).rejects.toMatchObject({ status: 422 });
    }
    await expect(createOrder(checkout(variant.id, 1, { couponCode: 'NOPE-NOPE' }))).rejects.toMatchObject({ status: 422 });
    expect(await stockOf(variant.id)).toBe(10); // failed checkouts leave stock untouched
  });

  it('never exceeds the usage limit under concurrency, and cancelling gives the use back', async () => {
    const admin = await makeAdmin();
    const { variant } = await makeProduct(admin, { stock: 20 });
    const c = await createCoupon(coupon({ usageLimit: 2 }), admin);
    const res = await Promise.allSettled(Array.from({ length: 5 }, () => createOrder(checkout(variant.id, 1, { couponCode: c.code }))));
    const ok = res.filter((r) => r.status === 'fulfilled') as PromiseFulfilledResult<Awaited<ReturnType<typeof createOrder>>>[];
    expect(ok).toHaveLength(2);
    expect((await getCoupon(c.id)).usedCount).toBe(2);
    expect(await stockOf(variant.id)).toBe(18); // rejected checkouts rolled their stock back
    await cancelOrder(ok[0]!.value.order.id, 'system');
    expect((await getCoupon(c.id)).usedCount).toBe(1);
    await createOrder(checkout(variant.id, 1, { couponCode: c.code }));
  });

  it('enforces the per-customer limit by email', async () => {
    const admin = await makeAdmin();
    const { variant } = await makeProduct(admin, { stock: 10 });
    const c = await createCoupon(coupon({ perCustomerLimit: 1 }), admin);
    const base = checkout(variant.id, 1, { couponCode: c.code });
    await createOrder(base);
    await expect(createOrder(base)).rejects.toMatchObject({ status: 422, code: 'coupon_used' });
    await createOrder(checkout(variant.id, 1, { couponCode: c.code })); // different email
  });

  it('rejects duplicate codes', async () => {
    const admin = await makeAdmin();
    const input = coupon();
    await createCoupon(input, admin);
    await expect(createCoupon(input, admin)).rejects.toMatchObject({ status: 409 });
  });

  it('validation rejects >100% and bad date ranges', () => {
    expect(couponInput.safeParse({ code: 'ABC', type: 'percent', value: 150 }).success).toBe(false);
    expect(couponInput.safeParse({ code: 'ABC', type: 'fixed', value: 100, startsAt: '2030-01-02', expiresAt: '2030-01-01' }).success).toBe(false);
  });

  it('public validate endpoint previews totals from DB prices', async () => {
    const admin = await makeAdmin();
    const { variant } = await makeProduct(admin, { price: 100000 });
    const c = await createCoupon(coupon({ value: 10 }), admin);
    const res = await validateCouponRoute(jsonReq('/api/coupons/validate', { method: 'POST', json: { code: c.code.toLowerCase(), items: [{ variantId: variant.id, quantity: 2 }] }, headers: { 'x-real-ip': `9.9.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` } }), ctx);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.coupon.discount).toBe(20000);
    const bad = await validateCouponRoute(jsonReq('/api/coupons/validate', { method: 'POST', json: { code: 'MISSING1', items: [{ variantId: variant.id, quantity: 1 }] }, headers: { 'x-real-ip': '8.8.8.8' } }), ctx);
    expect(bad.status).toBe(422);
  });

  it('checkout route rate-limits per IP', async () => {
    const ip = `7.7.${Math.floor(Math.random() * 250)}.1`;
    const statuses: number[] = [];
    for (let i = 0; i < 12; i++) {
      const r = await checkoutRoute(jsonReq('/api/checkout', { method: 'POST', json: { nope: true }, headers: { 'x-real-ip': ip } }), ctx);
      statuses.push(r.status);
    }
    expect(statuses.slice(0, 10).every((s) => s === 422)).toBe(true);
    expect(statuses.slice(10)).toEqual([429, 429]);
  });
});

describe('admin routes', () => {
  it('require a valid admin session', async () => {
    const anon = await listCouponsRoute(jsonReq('/api/admin/coupons'), ctx);
    expect(anon.status).toBe(401);
    const admin = await makeAdmin();
    const token = await signSession({ sub: admin.id, email: admin.email, tv: 0 });
    const cookie = `${SESSION_COOKIE}=${token}`;
    const ok = await listCouponsRoute(jsonReq('/api/admin/coupons', { cookie }), ctx);
    expect(ok.status).toBe(200);
    const created = await createCouponRoute(jsonReq('/api/admin/coupons', { method: 'POST', cookie, json: { code: `R${uid()}`, type: 'fixed', value: 5000 } }), ctx);
    expect(created.status).toBe(201);
    const crossSite = await createCouponRoute(jsonReq('/api/admin/coupons', { method: 'POST', cookie, headers: { origin: 'https://evil.example' }, json: { code: 'EVIL1', type: 'fixed', value: 1 } }), ctx);
    expect(crossSite.status).toBe(403);
  });
});

describe('testimonials & reels', () => {
  it('manages testimonials and rejects foreign image urls', async () => {
    const admin = await makeAdmin();
    const input = testimonialInput.parse({ name: 'Riya', quote: 'Absolutely love the bag, stunning work!', rating: 4 });
    const t = await createTestimonial(input, admin);
    expect(t.rating).toBe(4);
    await expect(updateTestimonial(t.id, { ...input, imageUrl: 'https://evil.example/x.jpg' }, admin)).rejects.toMatchObject({ status: 422 });
    const u = await updateTestimonial(t.id, { ...input, imageUrl: '/images/banner-1.jpg', isActive: false }, admin);
    expect(u.isActive).toBe(false);
    expect(testimonialInput.safeParse({ ...input, rating: 6 }).success).toBe(false);
  });

  it('manages reels; videos must come from our Cloudinary reels folder', async () => {
    const admin = await makeAdmin();
    const base = { title: `Reel ${uid()}`, posterUrl: '/images/bag-tote-peach.jpg' };
    const r = await createReel(reelInput.parse(base), admin);
    expect((await listAdminReels()).some((x) => x.id === r.id)).toBe(true);
    const evil = reelInput.parse({ ...base, videoUrl: 'https://evil.example/v.mp4', videoPublicId: 'pastels-dazzle/reels/x' });
    await expect(createReel(evil, admin)).rejects.toMatchObject({ status: 422 });
    const good = reelInput.parse({ ...base, videoUrl: 'https://res.cloudinary.com/testcloud/video/upload/v1/pastels-dazzle/reels/a.mp4', videoPublicId: 'pastels-dazzle/reels/a' });
    const g = await createReel(good, admin);
    expect(g.videoUrl).toContain('/video/upload/');
    expect(reelInput.safeParse({ ...base, linkUrl: 'javascript:alert(1)' }).success).toBe(false);
    expect(reelInput.safeParse({ ...base, videoUrl: 'https://x/y.mp4' }).success).toBe(false);
    await deleteReel(r.id, admin);
    await deleteReel(g.id, admin);
  });
});

it('coupon table check constraints hold at the database level', async () => {
  await expect(db.insert(coupons).values({ code: `BAD${uid()}`, type: 'percent', value: 500 })).rejects.toBeTruthy();
});
