import 'server-only';
import { prisma, Prisma } from '@/lib/db';
import { config } from '@/lib/config';

const num = (v: unknown) => Number(v ?? 0);

export interface DashboardData {
  days: number;
  revenue: number;
  revenuePrev: number;
  orders: number;
  ordersPrev: number;
  aov: number;
  newCustomers: number;
  newCustomersPrev: number;
  toFulfil: number;
  awaitingPayment: number;
  needsRefund: number;
  series: { day: string; revenue: number; orders: number }[];
  statusCounts: Record<string, number>;
  topProducts: { name: string; units: number; revenue: number }[];
  lowStock: { productId: string; name: string; color: string; sku: string; stock: number }[];
  recentOrders: { id: string; number: number; customerName: string; total: number; status: string; paymentStatus: string; createdAt: Date }[];
}

export async function getDashboard(days = 30): Promise<DashboardData> {
  const d = Math.min(90, Math.max(7, Math.floor(days)));
  const since = Prisma.sql`(now() - make_interval(days => ${d}::int))`;
  const prevSince = Prisma.sql`(now() - make_interval(days => ${d * 2}::int))`;

  const [kpi, series, status, top, low, recent, attention] = await Promise.all([
    prisma.$queryRaw<Record<string, unknown>[]>`
      select
        coalesce(sum(total) filter (where payment_status = 'paid' and coalesce(paid_at, created_at) >= ${since}), 0)::float8 as revenue,
        coalesce(sum(total) filter (where payment_status = 'paid' and coalesce(paid_at, created_at) >= ${prevSince} and coalesce(paid_at, created_at) < ${since}), 0)::float8 as revenue_prev,
        count(*) filter (where status <> 'cancelled' and created_at >= ${since})::int as orders,
        count(*) filter (where status <> 'cancelled' and created_at >= ${prevSince} and created_at < ${since})::int as orders_prev,
        (select count(*) from customers where created_at >= ${since})::int as new_customers,
        (select count(*) from customers where created_at >= ${prevSince} and created_at < ${since})::int as new_customers_prev
      from orders`,
    prisma.$queryRaw<Record<string, unknown>[]>`
      select to_char(g.day, 'YYYY-MM-DD') as day,
             coalesce(sum(o.total) filter (where o.payment_status = 'paid'), 0)::float8 as revenue,
             count(o.id) filter (where o.status <> 'cancelled')::int as orders
      from generate_series(
             (date_trunc('day', now() at time zone 'Asia/Kolkata') - make_interval(days => ${d - 1}::int))::date,
             (now() at time zone 'Asia/Kolkata')::date, interval '1 day') as g(day)
      left join orders o on (o.created_at at time zone 'Asia/Kolkata')::date = g.day
      group by g.day order by g.day`,
    prisma.$queryRaw<Record<string, unknown>[]>`select status, count(*)::int as n from orders group by status`,
    prisma.$queryRaw<Record<string, unknown>[]>`
      select i.name, sum(i.quantity)::int as units, sum(i.line_total)::float8 as revenue
      from order_items i join orders o on o.id = i.order_id
      where o.status <> 'cancelled' and o.created_at >= ${since}
      group by i.name order by units desc, revenue desc limit 5`,
    prisma.$queryRaw<Record<string, unknown>[]>`
      select p.id as product_id, p.name, v.color_name as color, v.sku, v.stock
      from product_variants v join products p on p.id = v.product_id
      where v.is_active and p.status = 'active' and v.stock <= ${config.lowStockThreshold}
      order by v.stock asc, p.name asc limit 8`,
    prisma.$queryRaw<Record<string, unknown>[]>`
      select id, number, shipping_address->>'name' as customer_name, total, status, payment_status, created_at
      from orders order by created_at desc limit 8`,
    prisma.$queryRaw<Record<string, unknown>[]>`
      select
        count(*) filter (where status in ('confirmed','processing'))::int as to_fulfil,
        count(*) filter (where status = 'pending' and payment_status <> 'paid')::int as awaiting_payment,
        count(*) filter (where status = 'cancelled' and payment_status = 'paid')::int as needs_refund
      from orders`,
  ]);

  const k = kpi[0] ?? {};
  const a = attention[0] ?? {};
  const orders = num(k.orders);
  const revenue = num(k.revenue);
  return {
    days: d,
    revenue,
    revenuePrev: num(k.revenue_prev),
    orders,
    ordersPrev: num(k.orders_prev),
    aov: orders ? Math.round(revenue / orders) : 0,
    newCustomers: num(k.new_customers),
    newCustomersPrev: num(k.new_customers_prev),
    toFulfil: num(a.to_fulfil),
    awaitingPayment: num(a.awaiting_payment),
    needsRefund: num(a.needs_refund),
    series: (series as unknown as { day: string; revenue: number; orders: number }[]).map((r) => ({
      day: r.day,
      revenue: num(r.revenue),
      orders: num(r.orders),
    })),
    statusCounts: Object.fromEntries((status as unknown as { status: string; n: number }[]).map((r) => [r.status, num(r.n)])),
    topProducts: (top as unknown as { name: string; units: number; revenue: number }[]).map((r) => ({
      name: r.name,
      units: num(r.units),
      revenue: num(r.revenue),
    })),
    lowStock: (low as unknown as { product_id: string; name: string; color: string; sku: string; stock: number }[]).map((r) => ({
      productId: r.product_id,
      name: r.name,
      color: r.color,
      sku: r.sku,
      stock: num(r.stock),
    })),
    recentOrders: (recent as unknown as { id: string; number: number; customer_name: string; total: number; status: string; payment_status: string; created_at: Date }[]).map((r) => ({
      id: r.id,
      number: num(r.number),
      customerName: r.customer_name,
      total: num(r.total),
      status: r.status,
      paymentStatus: r.payment_status,
      createdAt: new Date(r.created_at),
    })),
  };
}
