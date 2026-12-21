import 'server-only';
import { asc, desc, eq, ilike, or, sql, and, type SQL } from 'drizzle-orm';
import { db } from '@/db/client';
import { col } from '@/db/qualify';
import { customerAddresses, customers, orders } from '@/db/schema';
import type { AdminIdentity } from '@/lib/auth/guard';
import { notFound } from '@/lib/http';
import { escapeLike, pageParams } from '@/lib/utils';
import { audit } from './audit';

const ordersCount = sql<number>`(select count(*) from ${orders} o where o.customer_id = ${col(customers.id)} and o.status <> 'cancelled')::int`;
const totalSpent = sql<number>`coalesce((select sum(o.total) from ${orders} o where o.customer_id = ${col(customers.id)} and o.payment_status = 'paid'), 0)::float8`;
const lastOrderAt = sql<Date | null>`(select max(o.created_at) from ${orders} o where o.customer_id = ${col(customers.id)})`.mapWith(orders.createdAt);

export interface CustomerListQuery {
  page?: number;
  perPage?: number;
  q?: string;
  blocked?: 'true' | 'false';
  sort?: 'newest' | 'spent' | 'orders';
}

function buildWhere(q: CustomerListQuery): SQL | undefined {
  const c: (SQL | undefined)[] = [];
  if (q.q) {
    const like = `%${escapeLike(q.q)}%`;
    c.push(or(ilike(customers.name, like), ilike(customers.email, like), ilike(customers.phone, like)));
  }
  if (q.blocked) c.push(eq(customers.isBlocked, q.blocked === 'true'));
  return and(...c);
}

export async function listAdminCustomers(query: CustomerListQuery) {
  const { page, perPage, offset } = pageParams(query.page, query.perPage, 100);
  const where = buildWhere(query);
  const order =
    query.sort === 'spent' ? desc(totalSpent) : query.sort === 'orders' ? desc(ordersCount) : desc(customers.createdAt);
  const [rows, [{ count }]] = await Promise.all([
    db
      .select({
        id: customers.id,
        name: customers.name,
        email: customers.email,
        phone: customers.phone,
        isBlocked: customers.isBlocked,
        createdAt: customers.createdAt,
        ordersCount,
        totalSpent,
        lastOrderAt,
      })
      .from(customers)
      .where(where)
      .orderBy(order, asc(customers.id))
      .limit(perPage)
      .offset(offset),
    db.select({ count: sql<number>`count(*)::int` }).from(customers).where(where),
  ]);
  return { rows, total: count, page, perPage, pages: Math.max(1, Math.ceil(count / perPage)) };
}

export async function getAdminCustomer(id: string) {
  const [c] = await db
    .select({ ...customerColumns(), ordersCount, totalSpent, lastOrderAt })
    .from(customers)
    .where(eq(customers.id, id))
    .limit(1);
  if (!c) return null;
  const [addresses, recent] = await Promise.all([
    db.select().from(customerAddresses).where(eq(customerAddresses.customerId, id)).orderBy(desc(customerAddresses.isDefault), desc(customerAddresses.createdAt)),
    db
      .select({
        id: orders.id,
        number: orders.number,
        createdAt: orders.createdAt,
        status: orders.status,
        paymentStatus: orders.paymentStatus,
        total: orders.total,
      })
      .from(orders)
      .where(eq(orders.customerId, id))
      .orderBy(desc(orders.createdAt))
      .limit(50),
  ]);
  return { customer: c, addresses, orders: recent };
}

function customerColumns() {
  return {
    id: customers.id,
    name: customers.name,
    email: customers.email,
    phone: customers.phone,
    notes: customers.notes,
    isBlocked: customers.isBlocked,
    createdAt: customers.createdAt,
  };
}

export async function updateCustomer(
  id: string,
  patch: { notes?: string; isBlocked?: boolean; name?: string; phone?: string },
  admin: AdminIdentity
) {
  const [row] = await db
    .update(customers)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(customers.id, id))
    .returning({ id: customers.id });
  if (!row) throw notFound('Customer not found');
  await audit(admin, 'customer.update', 'customer', id, { fields: Object.keys(patch), ...(patch.isBlocked !== undefined ? { isBlocked: patch.isBlocked } : {}) });
  return row;
}

export async function exportAdminCustomers(query: CustomerListQuery, max = 5000) {
  return db
    .select({
      name: customers.name,
      email: customers.email,
      phone: customers.phone,
      isBlocked: customers.isBlocked,
      createdAt: customers.createdAt,
      ordersCount,
      totalSpent,
      lastOrderAt,
    })
    .from(customers)
    .where(buildWhere(query))
    .orderBy(desc(customers.createdAt))
    .limit(max);
}
