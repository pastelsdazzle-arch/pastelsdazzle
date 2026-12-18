import 'server-only';
import { and, count, desc, eq, ilike, inArray, sql, type SQL } from 'drizzle-orm';
import { db, type Tx } from '@/db/client';
import { couponRedemptions, coupons, productVariants, products } from '@/db/schema';
import type { AdminIdentity } from '@/lib/auth/guard';
import { config } from '@/lib/config';
import { ApiError, notFound } from '@/lib/http';
import { escapeLike, isUniqueViolation, pageParams } from '@/lib/utils';
import type { CouponInput } from '@/lib/validators/marketing';
import { audit } from './audit';

type Coupon = typeof coupons.$inferSelect;

const INVALID = 'This coupon code is invalid or no longer available';
const bad = (message: string, code = 'coupon_invalid') => new ApiError(422, message, code);

export interface Applied {
  couponId: string;
  code: string;
  /** Amount taken off the subtotal (paise). */
  discount: number;
  freeShipping: boolean;
}

/** Pure rule check + discount maths. `redeemedByEmail` = how many times this customer already used it. */
export function evaluateCoupon(c: Coupon, subtotal: number, redeemedByEmail = 0, now = new Date()): Applied {
  if (!c.isActive) throw bad(INVALID);
  if (c.startsAt && c.startsAt > now) throw bad('This coupon is not active yet');
  if (c.expiresAt && c.expiresAt <= now) throw bad('This coupon has expired');
  if (c.usageLimit > 0 && c.usedCount >= c.usageLimit) throw bad('This coupon has been fully redeemed');
  if (c.perCustomerLimit > 0 && redeemedByEmail >= c.perCustomerLimit) {
    throw bad('You have already used this coupon', 'coupon_used');
  }
  if (subtotal < c.minSubtotal) {
    throw bad(`Add items worth ₹${Math.ceil((c.minSubtotal - subtotal) / 100)} more to use this coupon`, 'coupon_min_subtotal');
  }
  let discount = c.type === 'percent' ? Math.floor((subtotal * c.value) / 100) : c.value;
  if (c.type === 'percent' && c.maxDiscount > 0) discount = Math.min(discount, c.maxDiscount);
  discount = Math.min(discount, subtotal);
  if (discount <= 0 && !c.freeShipping) throw bad(INVALID);
  return { couponId: c.id, code: c.code, discount, freeShipping: c.freeShipping };
}

export function orderTotals(subtotal: number, applied?: Applied | null) {
  const discount = applied?.discount ?? 0;
  // Free-shipping threshold is judged on the pre-discount subtotal.
  const shippingFee = applied?.freeShipping || subtotal >= config.freeShippingThreshold ? 0 : config.shippingFee;
  return { subtotal, discount, shippingFee, total: subtotal - discount + shippingFee };
}

async function redeemedBy(conn: Pick<Tx, 'select'>, couponId: string, email?: string) {
  if (!email) return 0;
  const [r] = await conn
    .select({ n: count() })
    .from(couponRedemptions)
    .where(and(eq(couponRedemptions.couponId, couponId), eq(couponRedemptions.email, email)));
  return r?.n ?? 0;
}

/**
 * Inside the checkout transaction: locks the coupon row (so the usage limit can't be oversold by
 * concurrent checkouts), validates it and returns the discount. Record it with `recordRedemption`.
 */
export async function lockAndApplyCoupon(tx: Tx, code: string, subtotal: number, email: string): Promise<Applied> {
  const [c] = await tx.select().from(coupons).where(eq(coupons.code, code)).for('update').limit(1);
  if (!c) throw bad(INVALID);
  return evaluateCoupon(c, subtotal, await redeemedBy(tx, c.id, email));
}

export async function recordRedemption(tx: Tx, applied: Applied, orderId: string, email: string) {
  await tx.insert(couponRedemptions).values({ couponId: applied.couponId, orderId, email, discount: applied.discount });
  await tx.update(coupons).set({ usedCount: sql`${coupons.usedCount} + 1` }).where(eq(coupons.id, applied.couponId));
}

/** Gives the use back when an order is cancelled/expired. Idempotent (redemption row is deleted once). */
export async function releaseRedemption(tx: Tx, orderId: string) {
  const [r] = await tx.delete(couponRedemptions).where(eq(couponRedemptions.orderId, orderId)).returning();
  if (r) {
    await tx
      .update(coupons)
      .set({ usedCount: sql`greatest(${coupons.usedCount} - 1, 0)` })
      .where(eq(coupons.id, r.couponId));
  }
}

/** Public "apply coupon" preview: prices the cart from the database, never from client numbers. */
export async function previewCoupon(code: string, items: { variantId: string; quantity: number }[], email?: string) {
  const ids = [...new Set(items.map((i) => i.variantId))];
  const rows = await db
    .select({ id: productVariants.id, price: products.price, active: productVariants.isActive, status: products.status })
    .from(productVariants)
    .innerJoin(products, eq(products.id, productVariants.productId))
    .where(inArray(productVariants.id, ids));
  const qty = new Map<string, number>();
  for (const i of items) qty.set(i.variantId, (qty.get(i.variantId) ?? 0) + i.quantity);
  let subtotal = 0;
  for (const r of rows) if (r.active && r.status === 'active') subtotal += r.price * Math.min(qty.get(r.id) ?? 0, config.maxQtyPerLine);

  const [c] = await db.select().from(coupons).where(eq(coupons.code, code)).limit(1);
  if (!c) throw bad(INVALID);
  const applied = evaluateCoupon(c, subtotal, await redeemedBy(db, c.id, email));
  return { code: applied.code, description: c.description, ...orderTotals(subtotal, applied), freeShipping: applied.freeShipping };
}

/* ───────────────────────── admin ───────────────────────── */

function dbError(e: unknown): never {
  if (isUniqueViolation(e, 'coupons_code_uq')) throw new ApiError(409, 'A coupon with that code already exists', 'conflict');
  throw e;
}

export async function listCoupons(q: { page?: number; perPage?: number; q?: string; status?: 'active' | 'inactive' | 'expired' }) {
  const { page, perPage, offset } = pageParams(q.page, q.perPage, 100);
  const conds: (SQL | undefined)[] = [];
  if (q.q) conds.push(ilike(coupons.code, `%${escapeLike(q.q.toUpperCase())}%`));
  if (q.status === 'active') conds.push(and(eq(coupons.isActive, true), sql`(${coupons.expiresAt} is null or ${coupons.expiresAt} > now())`));
  if (q.status === 'inactive') conds.push(eq(coupons.isActive, false));
  if (q.status === 'expired') conds.push(sql`${coupons.expiresAt} <= now()`);
  const where = and(...conds);
  const [items, [{ n }]] = await Promise.all([
    db.select().from(coupons).where(where).orderBy(desc(coupons.createdAt)).limit(perPage).offset(offset),
    db.select({ n: count() }).from(coupons).where(where),
  ]);
  return { items, page, perPage, total: n };
}

export async function getCoupon(id: string) {
  const [c] = await db.select().from(coupons).where(eq(coupons.id, id)).limit(1);
  if (!c) throw notFound('Coupon not found');
  const [agg] = await db
    .select({ n: count(), saved: sql<number>`coalesce(sum(${couponRedemptions.discount}), 0)::float8` })
    .from(couponRedemptions)
    .where(eq(couponRedemptions.couponId, id));
  return { ...c, redemptions: agg?.n ?? 0, totalDiscount: Number(agg?.saved ?? 0) };
}

export async function createCoupon(input: CouponInput, admin: AdminIdentity) {
  try {
    const [c] = await db.insert(coupons).values(input).returning();
    await audit(admin, 'coupon.create', 'coupon', c.id, { code: c.code });
    return c;
  } catch (e) {
    return dbError(e);
  }
}

export async function updateCoupon(id: string, input: CouponInput, admin: AdminIdentity) {
  try {
    const [c] = await db.update(coupons).set({ ...input, updatedAt: new Date() }).where(eq(coupons.id, id)).returning();
    if (!c) throw notFound('Coupon not found');
    await audit(admin, 'coupon.update', 'coupon', id, { code: c.code });
    return c;
  } catch (e) {
    return dbError(e);
  }
}

export async function deleteCoupon(id: string, admin: AdminIdentity) {
  const [c] = await db.delete(coupons).where(eq(coupons.id, id)).returning({ code: coupons.code });
  if (!c) throw notFound('Coupon not found');
  await audit(admin, 'coupon.delete', 'coupon', id, { code: c.code });
}
