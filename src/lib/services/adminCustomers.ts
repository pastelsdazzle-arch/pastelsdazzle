import 'server-only';
import { prisma, Prisma } from '@/lib/db';
import type { AdminIdentity } from '@/lib/auth/guard';
import { notFound } from '@/lib/http';
import { escapeLike, isRecordNotFound, pageParams } from '@/lib/utils';
import { audit } from './audit';

const ordersCount = Prisma.sql`(SELECT COUNT(*) FROM orders o WHERE o.customer_id = c.id AND o.status <> 'cancelled')::int`;
const totalSpent = Prisma.sql`COALESCE((SELECT SUM(o.total) FROM orders o WHERE o.customer_id = c.id AND o.payment_status = 'paid'), 0)::float8`;
const lastOrderAt = Prisma.sql`(SELECT MAX(o.created_at) FROM orders o WHERE o.customer_id = c.id)`;
const aggregates = Prisma.sql`${ordersCount} AS "ordersCount", ${totalSpent} AS "totalSpent", ${lastOrderAt} AS "lastOrderAt"`;

export interface CustomerListQuery {
  page?: number;
  perPage?: number;
  q?: string;
  blocked?: 'true' | 'false';
  sort?: 'newest' | 'spent' | 'orders';
}

interface CustomerAggregates {
  ordersCount: number;
  totalSpent: number;
  lastOrderAt: Date | null;
}

function buildWhere(q: CustomerListQuery): Prisma.Sql {
  const c: Prisma.Sql[] = [];
  if (q.q) {
    const like = `%${escapeLike(q.q)}%`;
    c.push(Prisma.sql`(c.name ILIKE ${like} OR c.email ILIKE ${like} OR c.phone ILIKE ${like})`);
  }
  if (q.blocked) c.push(Prisma.sql`c.is_blocked = ${q.blocked === 'true'}`);
  return c.length ? Prisma.sql`WHERE ${Prisma.join(c, ' AND ')}` : Prisma.empty;
}

export async function listAdminCustomers(query: CustomerListQuery) {
  const { page, perPage, offset } = pageParams(query.page, query.perPage, 100);
  const where = buildWhere(query);
  const order =
    query.sort === 'spent'
      ? Prisma.sql`"totalSpent" DESC`
      : query.sort === 'orders'
        ? Prisma.sql`"ordersCount" DESC`
        : Prisma.sql`c.created_at DESC`;
  const [rows, [{ count }]] = await Promise.all([
    prisma.$queryRaw<
      ({ id: string; name: string; email: string | null; phone: string | null; isBlocked: boolean; createdAt: Date } & CustomerAggregates)[]
    >`
      SELECT c.id, c.name, c.email, c.phone, c.is_blocked AS "isBlocked", c.created_at AS "createdAt", ${aggregates}
      FROM customers c ${where}
      ORDER BY ${order}, c.id ASC
      LIMIT ${perPage} OFFSET ${offset}`,
    prisma.$queryRaw<{ count: number }[]>`SELECT COUNT(*)::int AS count FROM customers c ${where}`,
  ]);
  return { rows, total: count, page, perPage, pages: Math.max(1, Math.ceil(count / perPage)) };
}

export async function getAdminCustomer(id: string) {
  const [c] = await prisma.$queryRaw<
    ({ id: string; name: string; email: string | null; phone: string | null; notes: string; isBlocked: boolean; createdAt: Date } & CustomerAggregates)[]
  >`
    SELECT c.id, c.name, c.email, c.phone, c.notes, c.is_blocked AS "isBlocked", c.created_at AS "createdAt", ${aggregates}
    FROM customers c WHERE c.id = ${id}::uuid LIMIT 1`;
  if (!c) return null;
  const [addresses, recent] = await Promise.all([
    prisma.customerAddress.findMany({ where: { customerId: id }, orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }] }),
    prisma.order.findMany({
      where: { customerId: id },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: { id: true, number: true, createdAt: true, status: true, paymentStatus: true, total: true },
    }),
  ]);
  return { customer: c, addresses, orders: recent };
}

export async function updateCustomer(
  id: string,
  patch: { notes?: string; isBlocked?: boolean; name?: string; phone?: string },
  admin: AdminIdentity
) {
  let row: { id: string };
  try {
    row = await prisma.customer.update({ where: { id }, data: { ...patch, updatedAt: new Date() }, select: { id: true } });
  } catch (e) {
    if (isRecordNotFound(e)) throw notFound('Customer not found');
    throw e;
  }
  await audit(admin, 'customer.update', 'customer', id, {
    fields: Object.keys(patch),
    ...(patch.isBlocked !== undefined ? { isBlocked: patch.isBlocked } : {}),
  });
  return row;
}

export async function exportAdminCustomers(query: CustomerListQuery, max = 5000) {
  return prisma.$queryRaw<({ name: string; email: string | null; phone: string | null; isBlocked: boolean; createdAt: Date } & CustomerAggregates)[]>`
    SELECT c.name, c.email, c.phone, c.is_blocked AS "isBlocked", c.created_at AS "createdAt", ${aggregates}
    FROM customers c ${buildWhere(query)}
    ORDER BY c.created_at DESC
    LIMIT ${max}`;
}
