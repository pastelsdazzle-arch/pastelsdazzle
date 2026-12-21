import 'server-only';
import { and, asc, desc, eq, ilike, or, sql, type SQL } from 'drizzle-orm';
import { db } from '@/db/client';
import { col } from '@/db/qualify';
import { customers, orderEvents, orderItems, orders } from '@/db/schema';
import { escapeLike, pageParams, parseOrderNumber } from '@/lib/utils';

export interface OrderListQuery {
  page?: number;
  perPage?: number;
  q?: string;
  status?: string;
  paymentStatus?: string;
  paymentMethod?: string;
  from?: string;
  to?: string;
  customerId?: string;
}

const IST = 'Asia/Kolkata';

function buildWhere(q: OrderListQuery): SQL | undefined {
  const c: (SQL | undefined)[] = [];
  if (q.q) {
    const num = parseOrderNumber(q.q);
    const like = `%${escapeLike(q.q)}%`;
    c.push(
      or(
        num != null ? eq(orders.number, num) : undefined,
        ilike(orders.email, like),
        ilike(orders.phone, like),
        sql`${orders.shippingAddress}->>'name' ilike ${like}`
      )
    );
  }
  if (q.status) c.push(sql`${orders.status} = ${q.status}`);
  if (q.paymentStatus) c.push(sql`${orders.paymentStatus} = ${q.paymentStatus}`);
  if (q.paymentMethod) c.push(sql`${orders.paymentMethod} = ${q.paymentMethod}`);
  if (q.customerId) c.push(eq(orders.customerId, q.customerId));
  if (q.from) c.push(sql`${orders.createdAt} >= (${q.from}::date)::timestamp AT TIME ZONE ${IST}`);
  if (q.to) c.push(sql`${orders.createdAt} < ((${q.to}::date + 1)::timestamp AT TIME ZONE ${IST})`);
  return and(...c);
}

const listSelect = {
  id: orders.id,
  number: orders.number,
  createdAt: orders.createdAt,
  customerName: sql<string>`${orders.shippingAddress}->>'name'`,
  email: orders.email,
  phone: orders.phone,
  status: orders.status,
  paymentStatus: orders.paymentStatus,
  paymentMethod: orders.paymentMethod,
  total: orders.total,
  itemCount: sql<number>`coalesce((select sum(i.quantity) from ${orderItems} i where i.order_id = ${col(orders.id)}), 0)::int`,
};

export async function listAdminOrders(query: OrderListQuery) {
  const { page, perPage, offset } = pageParams(query.page, query.perPage, 100);
  const where = buildWhere(query);
  const [rows, [{ count }]] = await Promise.all([
    db.select(listSelect).from(orders).where(where).orderBy(desc(orders.createdAt), desc(orders.number)).limit(perPage).offset(offset),
    db.select({ count: sql<number>`count(*)::int` }).from(orders).where(where),
  ]);
  return { rows, total: count, page, perPage, pages: Math.max(1, Math.ceil(count / perPage)) };
}

export async function exportAdminOrders(query: OrderListQuery, max = 5000) {
  return db
    .select({
      ...listSelect,
      subtotal: orders.subtotal,
      shippingFee: orders.shippingFee,
      discount: orders.discount,
      couponCode: orders.couponCode,
      address: orders.shippingAddress,
      tracking: orders.trackingNumber,
    })
    .from(orders)
    .where(buildWhere(query))
    .orderBy(desc(orders.createdAt))
    .limit(max);
}

export async function getAdminOrder(id: string) {
  const [o] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!o) return null;
  const [items, events, customer] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, id)).orderBy(asc(orderItems.name)),
    db.select().from(orderEvents).where(eq(orderEvents.orderId, id)).orderBy(desc(orderEvents.createdAt)),
    o.customerId
      ? db
          .select({ id: customers.id, name: customers.name, email: customers.email, isBlocked: customers.isBlocked })
          .from(customers)
          .where(eq(customers.id, o.customerId))
          .limit(1)
          .then((r) => r[0] ?? null)
      : Promise.resolve(null),
  ]);
  return { order: o, items, events, customer };
}

/** Public order tracking: needs order number + matching email; exposes no address/phone. */
export async function trackOrder(number: number, email: string) {
  const [o] = await db
    .select()
    .from(orders)
    .where(and(eq(orders.number, number), sql`lower(${orders.email}) = ${email.toLowerCase()}`))
    .limit(1);
  if (!o) return null;
  const [items, events] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, o.id)),
    db.select().from(orderEvents).where(eq(orderEvents.orderId, o.id)).orderBy(asc(orderEvents.createdAt)),
  ]);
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
    items: items.map((i) => ({ name: i.name, colorName: i.colorName, quantity: i.quantity, unitPrice: i.unitPrice, imageUrl: i.imageUrl })),
    timeline: events
      .filter((e) => e.type === 'created' || e.type === 'status_changed' || e.type === 'payment_received')
      .map((e) => ({ type: e.type, status: e.toStatus, at: e.createdAt })),
  };
}
