import 'server-only';
import type { Coupon } from '@prisma/client';
import { type Db, lockRow, prisma, Prisma, type Tx } from '@/lib/db';
import type { AdminIdentity } from '@/lib/auth/guard';
import { config } from '@/lib/config';
import { ApiError, notFound } from '@/lib/http';
import { escapeLike, isRecordNotFound, isUniqueViolation, pageParams } from '@/lib/utils';
import type { CouponInput } from '@/lib/validators/marketing';
import { audit } from './audit';

const INVALID = 'This coupon code is invalid or no longer available';
const bad = (message: string, code = 'coupon_invalid') => new ApiError(422, message, code);

export interface Applied {
  couponId: string;
  code: string;
  /** Amount taken off the subtotal (paise). */
  discount: number;
  freeShipping: boolean;
}

/** Pure rule check + discount maths. `redeemedByCustomer` = how many times this customer already used it. */
export function evaluateCoupon(c: Coupon, subtotal: number, redeemedByCustomer = 0, now = new Date()): Applied {
  if (!c.isActive) throw bad(INVALID);
  if (c.startsAt && c.startsAt > now) throw bad('This coupon is not active yet');
  if (c.expiresAt && c.expiresAt <= now) throw bad('This coupon has expired');
  if (c.usageLimit > 0 && c.usedCount >= c.usageLimit) throw bad('This coupon has been fully redeemed');
  if (c.perCustomerLimit > 0 && redeemedByCustomer >= c.perCustomerLimit) {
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

/** `shipping` is the charge for the order's weight and pincode (see lib/shipping). */
export function orderTotals(subtotal: number, shipping: number, applied?: Applied | null) {
  const discount = applied?.discount ?? 0;
  // Free-shipping threshold is judged on the pre-discount subtotal.
  const shippingFee = applied?.freeShipping || subtotal >= config.freeShippingThreshold ? 0 : shipping;
  return { subtotal, discount, shippingFee, total: subtotal - discount + shippingFee };
}

/** Who is ordering. Email is optional at checkout, so per-customer limits match on either value. */
export interface CouponCustomer {
  email?: string | null;
  phone?: string | null;
}

async function redeemedBy(conn: Db, couponId: string, { email, phone }: CouponCustomer) {
  const who: Prisma.CouponRedemptionWhereInput[] = [];
  if (email) who.push({ email });
  if (phone) who.push({ phone });
  return who.length ? conn.couponRedemption.count({ where: { couponId, OR: who } }) : 0;
}

/**
 * Inside the checkout transaction: locks the coupon row (so the usage limit can't be oversold by
 * concurrent checkouts), validates it and returns the discount. Record it with `recordRedemption`.
 */
export async function lockAndApplyCoupon(tx: Tx, code: string, subtotal: number, who: CouponCustomer): Promise<Applied> {
  const found = await tx.coupon.findUnique({ where: { code }, select: { id: true } });
  if (!found) throw bad(INVALID);
  await lockRow(tx, 'coupons', found.id);
  const c = await tx.coupon.findUniqueOrThrow({ where: { id: found.id } });
  return evaluateCoupon(c, subtotal, await redeemedBy(tx, c.id, who));
}

export async function recordRedemption(tx: Tx, applied: Applied, orderId: string, who: CouponCustomer) {
  await tx.couponRedemption.create({
    data: { couponId: applied.couponId, orderId, email: who.email ?? null, phone: who.phone ?? null, discount: applied.discount },
  });
  await tx.coupon.update({ where: { id: applied.couponId }, data: { usedCount: { increment: 1 } } });
}

/** Gives the use back when an order is cancelled/expired. Idempotent (redemption row is deleted once). */
export async function releaseRedemption(tx: Tx, orderId: string) {
  const r = await tx.couponRedemption.findUnique({ where: { orderId } });
  if (!r) return;
  await tx.couponRedemption.delete({ where: { id: r.id } });
  await tx.$executeRaw`UPDATE coupons SET used_count = GREATEST(used_count - 1, 0) WHERE id = ${r.couponId}::uuid`;
}

/** Public "apply coupon" preview: prices the cart from the database, never from client numbers. Shipping depends on the pincode, so the checkout page adds it. */
export async function previewCoupon(code: string, items: { variantId: string; quantity: number }[], who: CouponCustomer = {}) {
  const ids = [...new Set(items.map((i) => i.variantId))];
  const rows = await prisma.productVariant.findMany({
    where: { id: { in: ids } },
    select: { id: true, isActive: true, product: { select: { price: true, status: true } } },
  });
  const qty = new Map<string, number>();
  for (const i of items) qty.set(i.variantId, (qty.get(i.variantId) ?? 0) + i.quantity);
  let subtotal = 0;
  for (const r of rows) {
    if (r.isActive && r.product.status === 'active') subtotal += r.product.price * Math.min(qty.get(r.id) ?? 0, config.maxQtyPerLine);
  }

  const c = await prisma.coupon.findUnique({ where: { code } });
  if (!c) throw bad(INVALID);
  const applied = evaluateCoupon(c, subtotal, await redeemedBy(prisma, c.id, who));
  return { code: applied.code, description: c.description, subtotal, discount: applied.discount, freeShipping: applied.freeShipping };
}

/* ───────────────────────── admin ───────────────────────── */

function dbError(e: unknown): never {
  if (isUniqueViolation(e, 'coupons_code_uq', 'code')) throw new ApiError(409, 'A coupon with that code already exists', 'conflict');
  if (isRecordNotFound(e)) throw notFound('Coupon not found');
  throw e;
}

export async function listCoupons(q: { page?: number; perPage?: number; q?: string; status?: 'active' | 'inactive' | 'expired' }) {
  const { page, perPage, offset } = pageParams(q.page, q.perPage, 100);
  const now = new Date();
  const and: Prisma.CouponWhereInput[] = [];
  if (q.q) and.push({ code: { contains: escapeLike(q.q.toUpperCase()), mode: 'insensitive' } });
  if (q.status === 'active') and.push({ isActive: true, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] });
  if (q.status === 'inactive') and.push({ isActive: false });
  if (q.status === 'expired') and.push({ expiresAt: { lte: now } });
  const where: Prisma.CouponWhereInput = { AND: and };
  const [items, total] = await Promise.all([
    prisma.coupon.findMany({ where, orderBy: { createdAt: 'desc' }, take: perPage, skip: offset }),
    prisma.coupon.count({ where }),
  ]);
  return { items, page, perPage, total };
}

export async function getCoupon(id: string) {
  const c = await prisma.coupon.findUnique({ where: { id } });
  if (!c) throw notFound('Coupon not found');
  const agg = await prisma.couponRedemption.aggregate({ where: { couponId: id }, _count: true, _sum: { discount: true } });
  return { ...c, redemptions: agg._count, totalDiscount: Number(agg._sum.discount ?? 0) };
}

export async function createCoupon(input: CouponInput, admin: AdminIdentity) {
  try {
    const c = await prisma.coupon.create({ data: input });
    await audit(admin, 'coupon.create', 'coupon', c.id, { code: c.code });
    return c;
  } catch (e) {
    return dbError(e);
  }
}

export async function updateCoupon(id: string, input: CouponInput, admin: AdminIdentity) {
  try {
    const c = await prisma.coupon.update({ where: { id }, data: { ...input, updatedAt: new Date() } });
    await audit(admin, 'coupon.update', 'coupon', id, { code: c.code });
    return c;
  } catch (e) {
    return dbError(e);
  }
}

export async function deleteCoupon(id: string, admin: AdminIdentity) {
  try {
    const c = await prisma.coupon.delete({ where: { id }, select: { code: true } });
    await audit(admin, 'coupon.delete', 'coupon', id, { code: c.code });
  } catch (e) {
    dbError(e);
  }
}
