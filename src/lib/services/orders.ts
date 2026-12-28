import 'server-only';
import type { Customer, Order } from '@prisma/client';
import { lockRow, prisma, Prisma, transaction, type Tx } from '@/lib/db';
import type { AdminIdentity } from '@/lib/auth/guard';
import { runAfter } from '@/lib/after';
import { bustCatalog } from '@/lib/cache';
import { config, razorpayConfigured } from '@/lib/config';
import type { OrderStatus } from '@/lib/constants';
import { ApiError, conflict, forbidden, notFound } from '@/lib/http';
import {
  captureRazorpayPayment,
  createRazorpayOrder,
  listRazorpayOrderPayments,
  refundRazorpayPayment,
} from '@/lib/integrations/razorpay';
import { shippingCharge } from '@/lib/shipping';
import { formatOrderNumber, isUniqueViolation } from '@/lib/utils';
import type { CheckoutInput, OrderAction } from '@/lib/validators/orders';
import { audit } from './audit';
import { lockAndApplyCoupon, orderTotals, recordRedemption, releaseRedemption } from './coupons';
import { type OrderEmailKind, sendOrderEmail } from './notifications';

/* ───────────────────────── state machine ───────────────────────── */

export const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'shipped', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};

export const canTransition = (from: OrderStatus, to: OrderStatus) => TRANSITIONS[from].includes(to);

export const computeTotals = orderTotals;

type Actor = Pick<AdminIdentity, 'email'> | 'system' | 'customer';
const actorLabel = (a: Actor) => (typeof a === 'string' ? a : `admin:${a.email}`);

async function addEvent(
  tx: Tx,
  orderId: string,
  e: { type: string; from?: string | null; to?: string | null; note?: string; actor: string }
) {
  await tx.orderEvent.create({
    data: { orderId, type: e.type, fromStatus: e.from ?? null, toStatus: e.to ?? null, note: e.note ?? '', actor: e.actor },
  });
}

const email = (orderId: string, kind: OrderEmailKind) => runAfter(() => sendOrderEmail(orderId, kind));

async function lockOrder(tx: Tx, id: string): Promise<Order> {
  if (!(await lockRow(tx, 'orders', id))) throw notFound('Order not found');
  return tx.order.findUniqueOrThrow({ where: { id } });
}

async function restock(tx: Tx, orderId: string) {
  const items = await tx.orderItem.findMany({ where: { orderId }, select: { variantId: true, quantity: true } });
  for (const it of items) {
    if (!it.variantId) continue;
    await tx.productVariant.updateMany({ where: { id: it.variantId }, data: { stock: { increment: it.quantity } } });
  }
}

/* ───────────────────────── checkout ───────────────────────── */

/**
 * Finds or creates the customer record for a guest order. Email identifies the customer when given;
 * otherwise the mobile number does. Details typed at checkout are unverified, so they never reveal
 * or change the email already on a record.
 */
async function resolveCustomer(tx: Tx, c: CheckoutInput['customer']): Promise<Customer> {
  // Serialise orders from the same number, so two at once cannot create the customer twice.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`customer:${c.phone}`}))`;

  // Checked on both values: leaving the email out (or changing it) must not get around a block.
  const blocked = await tx.customer.findFirst({
    where: { isBlocked: true, OR: [{ phone: c.phone }, ...(c.email ? [{ email: c.email }] : [])] },
    select: { id: true },
  });
  if (blocked) throw forbidden('We are unable to process this order');

  if (!c.email) {
    const known = await tx.customer.findFirst({ where: { phone: c.phone }, orderBy: { updatedAt: 'desc' } });
    if (!known) return tx.customer.create({ data: { name: c.name, phone: c.phone } });
    // Without an email the phone is all we know them by, so their latest name is the right one.
    return known.email ? known : tx.customer.update({ where: { id: known.id }, data: { name: c.name, updatedAt: new Date() } });
  }

  const details = { name: c.name, phone: c.phone, updatedAt: new Date() };
  const known = await tx.customer.findUnique({ where: { email: c.email }, select: { id: true } });
  if (!known) {
    // Ordered before without an email: keep one record and add the email to it.
    const guest = await tx.customer.findFirst({ where: { phone: c.phone, email: null }, select: { id: true } });
    if (guest) return tx.customer.update({ where: { id: guest.id }, data: { ...details, email: c.email } });
  }
  return tx.customer.upsert({ where: { email: c.email }, create: { ...details, email: c.email }, update: details });
}

export interface CheckoutResult {
  order: {
    id: string;
    number: number;
    orderNumber: string;
    status: OrderStatus;
    paymentStatus: string;
    paymentMethod: string;
    subtotal: number;
    shippingFee: number;
    discount: number;
    couponCode: string | null;
    total: number;
    currency: string;
  };
  razorpay?: { keyId: string; orderId: string; amount: number; currency: string };
}

function toResult(o: Order): CheckoutResult {
  return {
    order: {
      id: o.id,
      number: o.number,
      orderNumber: formatOrderNumber(o.number),
      status: o.status as OrderStatus,
      paymentStatus: o.paymentStatus,
      paymentMethod: o.paymentMethod,
      subtotal: o.subtotal,
      shippingFee: o.shippingFee,
      discount: o.discount,
      couponCode: o.couponCode,
      total: o.total,
      currency: o.currency,
    },
    razorpay:
      o.paymentMethod === 'razorpay' && o.razorpayOrderId && o.paymentStatus !== 'paid'
        ? { keyId: config.razorpay.keyId, orderId: o.razorpayOrderId, amount: o.total, currency: o.currency }
        : undefined,
  };
}

export async function createOrder(input: CheckoutInput, opts: { idempotencyKey?: string | null } = {}): Promise<CheckoutResult> {
  if (!razorpayConfigured()) {
    throw new ApiError(503, 'Payments are not available right now. Please try again shortly.', 'payments_unavailable');
  }

  const key = opts.idempotencyKey?.trim() || null;
  if (key) {
    const existing = await prisma.order.findUnique({ where: { idempotencyKey: key } });
    if (existing) return toResult(existing);
  }

  // The shopper changed something after closing the payment window: free the stock their earlier attempt holds.
  if (input.replaces) await releaseUnpaid(input.replaces);

  // Merge duplicate lines; sort for a stable lock order (avoids deadlocks between concurrent checkouts).
  const wanted = new Map<string, number>();
  for (const l of input.items) wanted.set(l.variantId, Math.min(config.maxQtyPerLine, (wanted.get(l.variantId) ?? 0) + l.quantity));
  const variantIds = [...wanted.keys()].sort();

  let created: Order;
  try {
    created = await transaction(async (tx) => {
      const rows = await tx.productVariant.findMany({
        where: { id: { in: variantIds } },
        include: {
          product: {
            include: { images: { select: { url: true, variantId: true }, orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }] } },
          },
        },
      });

      const lines = variantIds.map((id) => {
        const v = rows.find((x) => x.id === id);
        if (!v || !v.isActive || v.product.status !== 'active') {
          throw conflict('An item in your cart is no longer available', { variantId: id });
        }
        const quantity = wanted.get(id)!;
        const photo = v.product.images.find((x) => x.variantId === v.id) ?? v.product.images.find((x) => !x.variantId) ?? v.product.images[0];
        return { v, p: v.product, image: photo?.url ?? null, quantity, lineTotal: v.product.price * quantity };
      });

      const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
      const who = { email: input.customer.email ?? null, phone: input.customer.phone };
      const applied = input.couponCode ? await lockAndApplyCoupon(tx, input.couponCode, subtotal, who) : null;
      const shipping = shippingCharge(
        input.shippingAddress.pincode,
        lines.map((l) => ({ weightGrams: l.p.weightGrams, quantity: l.quantity }))
      );
      const totals = computeTotals(subtotal, shipping, applied);

      const customer = await resolveCustomer(tx, input.customer);

      // Atomic, race-free stock reservation: the row only changes if enough stock is left.
      for (const l of lines) {
        const res = await tx.productVariant.updateMany({
          where: { id: l.v.id, stock: { gte: l.quantity } },
          data: { stock: { decrement: l.quantity } },
        });
        if (res.count === 0) {
          const left = Math.max(0, l.v.stock);
          throw conflict(
            left === 0 ? `${l.p.name} (${l.v.colorName}) is out of stock` : `Only ${left} of ${l.p.name} (${l.v.colorName}) left`,
            { variantId: l.v.id, available: left }
          );
        }
      }

      const order = await tx.order.create({
        data: {
          customerId: customer.id,
          email: who.email,
          phone: input.customer.phone,
          status: 'pending',
          paymentStatus: 'pending',
          paymentMethod: 'razorpay',
          currency: config.currency,
          subtotal: totals.subtotal,
          shippingFee: totals.shippingFee,
          discount: totals.discount,
          couponId: applied?.couponId ?? null,
          couponCode: applied?.code ?? null,
          total: totals.total,
          shippingAddress: input.shippingAddress as unknown as Prisma.InputJsonValue,
          customerNote: input.note,
          idempotencyKey: key,
          expiresAt: new Date(Date.now() + config.pendingOrderTtlMinutes * 60_000),
        },
      });

      if (applied) await recordRedemption(tx, applied, order.id, who);

      await tx.orderItem.createMany({
        data: lines.map((l) => ({
          orderId: order.id,
          productId: l.p.id,
          variantId: l.v.id,
          name: l.p.name,
          colorName: l.v.colorName,
          sku: l.v.sku,
          imageUrl: l.image,
          unitPrice: l.p.price,
          quantity: l.quantity,
          lineTotal: l.lineTotal,
        })),
      });

      await addEvent(tx, order.id, {
        type: 'created',
        to: order.status,
        note: 'Order placed, awaiting payment',
        actor: 'customer',
      });
      return order;
    });
  } catch (e) {
    if (key && isUniqueViolation(e, 'orders_idempotency_uq', 'idempotency_key', 'idempotencyKey')) {
      const existing = await prisma.order.findUnique({ where: { idempotencyKey: key } });
      if (existing) return toResult(existing);
    }
    throw e;
  }

  // Stock changed: let the cached storefront pick up "sold out" / "only N left".
  bustCatalog();

  if (created.customerId) {
    const customerId = created.customerId;
    runAfter(() => rememberAddress(customerId, input.shippingAddress));
  }

  // Create the Razorpay order; if that fails, give the stock straight back.
  try {
    const rp = await createRazorpayOrder({
      amount: created.total,
      currency: created.currency,
      receipt: formatOrderNumber(created.number),
    });
    const updated = await prisma.order.update({ where: { id: created.id }, data: { razorpayOrderId: rp.id } });
    return toResult(updated);
  } catch (e) {
    await cancelOrder(created.id, 'system', 'Could not create payment session').catch(() => {});
    throw e;
  }
}

/** Keeps the address on the customer record (deduplicated, at most 10). Runs after the response. */
async function rememberAddress(customerId: string, a: CheckoutInput['shippingAddress']) {
  const saved = await prisma.customerAddress.findMany({ where: { customerId }, select: { line1: true, pincode: true } });
  if (saved.length >= 10 || saved.some((x) => x.line1 === a.line1 && x.pincode === a.pincode)) return;
  await prisma.customerAddress.create({ data: { customerId, ...a, isDefault: saved.length === 0 } });
}

/* ───────────────────────── payments ───────────────────────── */

export type PaymentRef = { orderId: string } | { razorpayOrderId: string };

export interface PaidOrder {
  id: string;
  number: number;
  status: OrderStatus;
  paymentStatus: string;
}

/**
 * Marks an order paid and confirms it. The shopper is waiting on this, so it is one statement (one trip to the
 * database). The row lock makes it safe when the browser and the Razorpay webhook arrive together: only the
 * first one changes anything.
 */
export async function markOrderPaid(
  ref: PaymentRef,
  paymentId: string,
  actor: Actor,
  note = ''
): Promise<{ order: PaidOrder; changed: boolean }> {
  const match = 'orderId' in ref ? Prisma.sql`id = ${ref.orderId}::uuid` : Prisma.sql`razorpay_order_id = ${ref.razorpayOrderId}`;
  const [row] = await prisma.$queryRaw<(PaidOrder & { changed: boolean; oldStatus: OrderStatus })[]>`
    WITH o AS (
      SELECT id, number, status, payment_status FROM orders WHERE ${match} FOR UPDATE
    ), u AS (
      UPDATE orders SET
        payment_status = 'paid',
        razorpay_payment_id = COALESCE(NULLIF(${paymentId}, ''), orders.razorpay_payment_id),
        paid_at = now(),
        expires_at = NULL,
        updated_at = now(),
        status = CASE WHEN o.status = 'pending' THEN 'confirmed' ELSE o.status END
      FROM o
      WHERE orders.id = o.id AND o.payment_status NOT IN ('paid', 'refunded')
      RETURNING orders.id, orders.status, orders.payment_status
    ), e AS (
      INSERT INTO order_events (order_id, type, from_status, to_status, note, actor)
      SELECT u.id, 'payment_received', o.status, u.status,
             CASE WHEN o.status = 'cancelled'
                  THEN 'Payment received AFTER the order was cancelled — refund required'
                  ELSE ${note || 'Payment received'} END,
             ${actorLabel(actor)}
      FROM u JOIN o ON o.id = u.id
    )
    SELECT o.id, o.number, o.status AS "oldStatus", COALESCE(u.status, o.status) AS status,
           COALESCE(u.payment_status, o.payment_status) AS "paymentStatus", (u.id IS NOT NULL) AS changed
    FROM o LEFT JOIN u ON u.id = o.id`;
  if (!row) throw notFound('Order not found');
  const { changed, oldStatus, ...order } = row;
  if (changed && oldStatus === 'pending') email(order.id, 'confirmed');
  return { order, changed };
}

export async function markPaymentFailed(razorpayOrderId: string, reason: string) {
  await transaction(async (tx) => {
    const found = await tx.order.findUnique({ where: { razorpayOrderId }, select: { id: true } });
    if (!found) return;
    const o = await lockOrder(tx, found.id);
    if (o.paymentStatus !== 'pending') return;
    await tx.order.update({ where: { id: o.id }, data: { paymentStatus: 'failed', updatedAt: new Date() } });
    await addEvent(tx, o.id, { type: 'payment_failed', note: reason.slice(0, 300), actor: 'system' });
  });
}

/* ───────────────────────── fulfilment ───────────────────────── */

export async function cancelOrder(orderId: string, actor: Actor, note = '') {
  const updated = await transaction(async (tx) => {
    const o = await lockOrder(tx, orderId);
    if (!canTransition(o.status as OrderStatus, 'cancelled')) {
      throw conflict(`A ${o.status} order cannot be cancelled`);
    }
    if (!o.stockReleased) await restock(tx, o.id);
    await releaseRedemption(tx, o.id);
    const u = await tx.order.update({
      where: { id: o.id },
      data: { status: 'cancelled', stockReleased: true, cancelledAt: new Date(), expiresAt: null, updatedAt: new Date() },
    });
    await addEvent(tx, o.id, {
      type: 'status_changed',
      from: o.status,
      to: 'cancelled',
      note: o.paymentStatus === 'paid' ? `${note} (paid — issue a refund)`.trim() : note,
      actor: actorLabel(actor),
    });
    return u;
  });
  bustCatalog(); // stock went back on sale
  if (actor !== 'system') email(orderId, 'cancelled');
  return updated;
}

export async function advanceOrder(
  orderId: string,
  to: 'processing' | 'shipped' | 'delivered',
  admin: AdminIdentity,
  data: { carrier?: string; trackingNumber?: string; trackingUrl?: string; note?: string } = {}
) {
  const updated = await transaction(async (tx) => {
    const o = await lockOrder(tx, orderId);
    if (!canTransition(o.status as OrderStatus, to)) {
      throw conflict(`Cannot move a ${o.status} order to ${to}`);
    }
    if (o.paymentMethod === 'razorpay' && o.paymentStatus !== 'paid') {
      throw conflict('This order has not been paid yet');
    }
    const now = new Date();
    const patch: Prisma.OrderUpdateInput = { status: to, updatedAt: now };
    if (to === 'shipped') {
      patch.shippedAt = now;
      if (data.carrier !== undefined) patch.carrier = data.carrier || null;
      if (data.trackingNumber !== undefined) patch.trackingNumber = data.trackingNumber || null;
      if (data.trackingUrl !== undefined) patch.trackingUrl = data.trackingUrl || null;
    }
    if (to === 'delivered') {
      patch.deliveredAt = now;
    }
    const u = await tx.order.update({ where: { id: o.id }, data: patch });
    await addEvent(tx, o.id, {
      type: 'status_changed',
      from: o.status,
      to,
      note: [data.note, to === 'shipped' && data.trackingNumber ? `Tracking ${data.trackingNumber}` : ''].filter(Boolean).join(' · '),
      actor: actorLabel(admin),
    });
    return u;
  });
  if (to === 'shipped') email(orderId, 'shipped');
  if (to === 'delivered') email(orderId, 'delivered');
  return updated;
}

/** Collect payment manually (e.g. a direct UPI or bank transfer). */
export async function adminMarkPaid(orderId: string, admin: AdminIdentity, note: string) {
  const o = await prisma.order.findUnique({ where: { id: orderId }, select: { status: true, paymentStatus: true } });
  if (!o) throw notFound('Order not found');
  if (o.status === 'cancelled') throw conflict('Cannot mark a cancelled order as paid');
  if (o.paymentStatus === 'paid') throw conflict('Order is already paid');
  return markOrderPaid({ orderId }, '', admin, note || 'Marked as paid by admin');
}

export async function refundOrder(orderId: string, admin: AdminIdentity, note = '') {
  const updated = await transaction(async (tx) => {
    const o = await lockOrder(tx, orderId);
    if (o.paymentStatus !== 'paid') throw conflict('Only paid orders can be refunded');
    if (!['cancelled', 'delivered', 'shipped'].includes(o.status)) {
      throw conflict('Cancel the order first, then refund it');
    }
    let refundId: string | null = null;
    let detail = note;
    if (o.paymentMethod === 'razorpay' && o.razorpayPaymentId) {
      if (!razorpayConfigured()) {
        throw new ApiError(503, 'Razorpay is not configured. Add the API keys, or refund from the Razorpay dashboard.', 'payments_unavailable');
      }
      const r = await refundRazorpayPayment(o.razorpayPaymentId, o.total);
      refundId = r.id;
      detail = `${note} Razorpay refund ${r.id}`.trim();
    } else {
      detail = `${note} Refunded manually`.trim();
    }
    const u = await tx.order.update({
      where: { id: o.id },
      data: { paymentStatus: 'refunded', razorpayRefundId: refundId, updatedAt: new Date() },
    });
    await addEvent(tx, o.id, { type: 'refunded', note: detail, actor: actorLabel(admin) });
    return u;
  });
  email(orderId, 'refunded');
  return updated;
}

/** Records a refund performed on the provider side (Razorpay webhook). */
export async function markRefundedByProvider(razorpayPaymentId: string, refundId: string) {
  await transaction(async (tx) => {
    const found = await tx.order.findFirst({ where: { razorpayPaymentId }, select: { id: true } });
    if (!found) return;
    const o = await lockOrder(tx, found.id);
    if (o.paymentStatus === 'refunded') return;
    await tx.order.update({ where: { id: o.id }, data: { paymentStatus: 'refunded', razorpayRefundId: refundId, updatedAt: new Date() } });
    await addEvent(tx, o.id, { type: 'refunded', note: `Razorpay refund ${refundId}`, actor: 'system' });
  });
}

/** Applies an admin action from the orders detail screen. */
export async function applyOrderAction(orderId: string, action: OrderAction, admin: AdminIdentity) {
  let result: unknown;
  switch (action.action) {
    case 'status':
      result = await advanceOrder(orderId, action.status, admin, {
        carrier: action.carrier,
        trackingNumber: action.trackingNumber,
        trackingUrl: action.trackingUrl,
        note: action.note,
      });
      break;
    case 'cancel':
      result = await cancelOrder(orderId, admin, action.note);
      break;
    case 'mark-paid':
      result = (await adminMarkPaid(orderId, admin, action.note)).order;
      break;
    case 'refund':
      result = await refundOrder(orderId, admin, action.note);
      break;
    case 'note': {
      const r = await prisma.order.updateMany({ where: { id: orderId }, data: { adminNote: action.adminNote, updatedAt: new Date() } });
      if (!r.count) throw notFound('Order not found');
      result = { ok: true };
      break;
    }
  }
  await audit(admin, `order.${action.action}`, 'order', orderId, action.action === 'note' ? undefined : { ...action });
  return result;
}

/* ───────────────────────── expiry ───────────────────────── */

/** Asks Razorpay whether an order has been paid and, if so, confirms it. Returns null while it is unpaid. */
export async function confirmIfPaid(ref: { razorpayOrderId: string }): Promise<PaidOrder | null> {
  const payments = await listRazorpayOrderPayments(ref.razorpayOrderId);
  const good = payments.find((p) => p.status === 'captured') ?? payments.find((p) => p.status === 'authorized');
  if (!good) return null;
  if (good.status === 'authorized') await captureRazorpayPayment(good.id, good.amount);
  return (await markOrderPaid(ref, good.id, 'system', 'Payment found at Razorpay')).order;
}

/**
 * Closes an unpaid order, but asks Razorpay first: if the money did arrive (the shopper's browser and the
 * webhook both failed to tell us) the order is confirmed instead of being cancelled.
 */
async function settleOrCancel(o: { id: string; razorpayOrderId: string | null }, note: string): Promise<'paid' | 'cancelled'> {
  if (o.razorpayOrderId && razorpayConfigured() && (await confirmIfPaid({ razorpayOrderId: o.razorpayOrderId }))) return 'paid';
  await cancelOrder(o.id, 'system', note);
  return 'cancelled';
}

/** Cancels the shopper's own earlier unpaid attempt. The order id is an unguessable UUID only their browser has. */
async function releaseUnpaid(orderId: string) {
  const o = await prisma.order.findUnique({
    where: { id: orderId },
    select: { id: true, number: true, status: true, razorpayOrderId: true },
  });
  if (!o) return;
  if (o.status !== 'pending') {
    if (o.status === 'cancelled') return;
    throw conflict(`Your payment for order ${formatOrderNumber(o.number)} already went through.`);
  }
  if ((await settleOrCancel(o, 'Replaced by a new checkout')) === 'paid') {
    throw conflict(`Your payment for order ${formatOrderNumber(o.number)} already went through.`);
  }
}

/** Closes unpaid orders past their payment window and returns their stock. Safe to call often. */
export async function expirePendingOrders(limit = 50): Promise<number> {
  const due = await prisma.order.findMany({
    where: {
      status: 'pending',
      paymentMethod: 'razorpay',
      paymentStatus: { in: ['pending', 'failed'] },
      expiresAt: { lt: new Date() },
    },
    orderBy: { expiresAt: 'asc' },
    take: limit,
    select: { id: true, razorpayOrderId: true },
  });
  let n = 0;
  for (const o of due) {
    try {
      if ((await settleOrCancel(o, 'Payment window expired')) === 'cancelled') n++;
    } catch (e) {
      // Lost a race with a payment/cancel — fine.
      if (!(e instanceof ApiError)) console.error('[expire] failed', o.id, (e as Error).message);
    }
  }
  return n;
}
