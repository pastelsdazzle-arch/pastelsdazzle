import 'server-only';
import { prisma, Prisma } from '@/lib/db';
import type { ShippingAddress } from '@/lib/constants';
import { escapeLike, pageParams, parseOrderNumber } from '@/lib/utils';

export interface OrderListQuery {
  page?: number;
  perPage?: number;
  q?: string;
  status?: string;
  paymentStatus?: string;
  from?: string;
  to?: string;
  customerId?: string;
}

const IST = 'Asia/Kolkata';

function buildWhere(q: OrderListQuery): Prisma.Sql {
  const c: Prisma.Sql[] = [];
  if (q.q) {
    const num = parseOrderNumber(q.q);
    const like = `%${escapeLike(q.q)}%`;
    const parts = [
      Prisma.sql`o.email ILIKE ${like}`,
      Prisma.sql`o.phone ILIKE ${like}`,
      Prisma.sql`o.shipping_address->>'name' ILIKE ${like}`,
    ];
    if (num != null) parts.unshift(Prisma.sql`o.number = ${num}`);
    c.push(Prisma.sql`(${Prisma.join(parts, ' OR ')})`);
  }
  if (q.status === 'to_ship') c.push(Prisma.sql`o.status IN ('confirmed', 'processing')`);
  else if (q.status) c.push(Prisma.sql`o.status = ${q.status}`);
  if (q.paymentStatus) c.push(Prisma.sql`o.payment_status = ${q.paymentStatus}`);
  if (q.customerId) c.push(Prisma.sql`o.customer_id = ${q.customerId}::uuid`);
  if (q.from) c.push(Prisma.sql`o.created_at >= (${q.from}::date)::timestamp AT TIME ZONE ${IST}`);
  if (q.to) c.push(Prisma.sql`o.created_at < ((${q.to}::date + 1)::timestamp AT TIME ZONE ${IST})`);
  return c.length ? Prisma.sql`WHERE ${Prisma.join(c, ' AND ')}` : Prisma.empty;
}

const listColumns = Prisma.sql`
  o.id, o.number, o.created_at AS "createdAt", o.shipping_address->>'name' AS "customerName", o.email, o.phone,
  o.status, o.payment_status AS "paymentStatus", o.payment_method AS "paymentMethod", o.total,
  COALESCE((SELECT SUM(i.quantity) FROM order_items i WHERE i.order_id = o.id), 0)::int AS "itemCount"`;

export interface AdminOrderRow {
  id: string;
  number: number;
  createdAt: Date;
  customerName: string;
  email: string | null;
  phone: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  total: number;
  itemCount: number;
}

/** Paid orders waiting to be packed or sent (the number next to Orders in the menu). */
export const countToShip = () => prisma.order.count({ where: { status: { in: ['confirmed', 'processing'] } } });

export async function listAdminOrders(query: OrderListQuery) {
  const { page, perPage, offset } = pageParams(query.page, query.perPage, 100);
  const where = buildWhere(query);
  const [rows, [{ count }], [counts]] = await Promise.all([
    prisma.$queryRaw<AdminOrderRow[]>`
      SELECT ${listColumns} FROM orders o ${where}
      ORDER BY o.created_at DESC, o.number DESC
      LIMIT ${perPage} OFFSET ${offset}`,
    prisma.$queryRaw<{ count: number }[]>`SELECT COUNT(*)::int AS count FROM orders o ${where}`,
    // Numbers on the tabs: always for the whole shop, whatever is being searched.
    prisma.$queryRaw<{ to_ship: number; pending: number; refund: number }[]>`
      SELECT COUNT(*) FILTER (WHERE status IN ('confirmed', 'processing'))::int AS to_ship,
             COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
             COUNT(*) FILTER (WHERE status = 'cancelled' AND payment_status = 'paid')::int AS refund
      FROM orders`,
  ]);
  return { counts, rows, total: count, page, perPage, pages: Math.max(1, Math.ceil(count / perPage)) };
}

export async function exportAdminOrders(query: OrderListQuery, max = 5000) {
  return prisma.$queryRaw<
    (AdminOrderRow & {
      subtotal: number;
      shippingFee: number;
      discount: number;
      couponCode: string | null;
      address: ShippingAddress;
      tracking: string | null;
    })[]
  >`
    SELECT ${listColumns}, o.subtotal, o.shipping_fee AS "shippingFee", o.discount, o.coupon_code AS "couponCode",
           o.shipping_address AS address, o.tracking_number AS tracking
    FROM orders o ${buildWhere(query)}
    ORDER BY o.created_at DESC
    LIMIT ${max}`;
}

export async function getAdminOrder(id: string) {
  const o = await prisma.order.findUnique({ where: { id } });
  if (!o) return null;
  const [items, events, customer] = await Promise.all([
    prisma.orderItem.findMany({ where: { orderId: id }, orderBy: { name: 'asc' } }),
    prisma.orderEvent.findMany({ where: { orderId: id }, orderBy: { createdAt: 'desc' } }),
    o.customerId
      ? prisma.customer.findUnique({
          where: { id: o.customerId },
          select: { id: true, name: true, email: true, isBlocked: true },
        })
      : Promise.resolve(null),
  ]);
  return { order: { ...o, shippingAddress: o.shippingAddress as unknown as ShippingAddress }, items, events, customer };
}

/** Public order tracking: needs order number + the email or mobile on it; exposes no address/phone. */
export async function trackOrder(number: number, contact: string) {
  const o = await prisma.order.findFirst({
    // The validator normalises both the way they are stored: exact match (no LIKE wildcards).
    where: contact.includes('@') ? { number, email: contact } : { number, phone: contact },
    include: {
      items: { select: { name: true, colorName: true, quantity: true, unitPrice: true, imageUrl: true } },
      events: { orderBy: { createdAt: 'asc' }, select: { type: true, toStatus: true, createdAt: true } },
    },
  });
  if (!o) return null;
  return {
    number: o.number,
    status: o.status,
    paymentStatus: o.paymentStatus,
    paymentMethod: o.paymentMethod,
    subtotal: o.subtotal,
    shippingFee: o.shippingFee,
    discount: o.discount,
    total: o.total,
    currency: o.currency,
    carrier: o.carrier,
    trackingNumber: o.trackingNumber,
    trackingUrl: o.trackingUrl,
    placedAt: o.createdAt,
    items: o.items,
    timeline: o.events
      .filter((e) => e.type === 'created' || e.type === 'status_changed' || e.type === 'payment_received')
      .map((e) => ({ type: e.type, status: e.toStatus, at: e.createdAt })),
  };
}
