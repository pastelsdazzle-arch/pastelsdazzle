'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Badge, fmtDate, money, orderNo, PageHead, useFetch } from './ui';

interface D {
  days: number; revenue: number; revenuePrev: number; orders: number; ordersPrev: number; aov: number;
  newCustomers: number; newCustomersPrev: number; toFulfil: number; awaitingPayment: number; needsRefund: number;
  series: { day: string; revenue: number; orders: number }[];
  statusCounts: Record<string, number>;
  topProducts: { name: string; units: number; revenue: number }[];
  lowStock: { productId: string; name: string; color: string; sku: string; stock: number }[];
  recentOrders: { id: string; number: number; customerName: string; total: number; status: string; paymentStatus: string; createdAt: string }[];
}

const delta = (a: number, b: number) => (b === 0 ? (a > 0 ? '+new' : '—') : `${a >= b ? '+' : ''}${Math.round(((a - b) / b) * 100)}%`);

export function Dashboard() {
  const [days, setDays] = useState(30);
  const { data: d, error, loading } = useFetch<D>(`/api/admin/dashboard?days=${days}`);
  const max = Math.max(1, ...(d?.series.map((s) => s.revenue) ?? [1]));
  const kpi = (l: string, v: string, a: number, b: number) => (
    <div className="adm-card adm-kpi">
      <div className="l">{l}</div>
      <div className="v">{v}</div>
      <div className={`d ${a >= b ? 'up' : 'down'}`}>{delta(a, b)} vs previous {days}d</div>
    </div>
  );
  return (
    <>
      <PageHead title="Dashboard">
        <select className="adm-sel" value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Range">
          {[7, 30, 90].map((n) => <option key={n} value={n}>Last {n} days</option>)}
        </select>
      </PageHead>
      {error && <div className="adm-err">{error}</div>}
      {!d ? (loading && <div className="adm-empty">Loading…</div>) : (
        <div className="adm-grid">
          <div className="adm-grid adm-kpis">
            {kpi('Revenue (paid)', money(d.revenue), d.revenue, d.revenuePrev)}
            {kpi('Orders', String(d.orders), d.orders, d.ordersPrev)}
            <div className="adm-card adm-kpi"><div className="l">Avg. order value</div><div className="v">{money(d.aov)}</div></div>
            {kpi('New customers', String(d.newCustomers), d.newCustomers, d.newCustomersPrev)}
          </div>
          <div className="adm-grid adm-kpis">
            <Link href="/admin/orders?status=confirmed" className="adm-card adm-kpi"><div className="l">To fulfil</div><div className="v">{d.toFulfil}</div></Link>
            <Link href="/admin/orders?status=pending" className="adm-card adm-kpi"><div className="l">Awaiting payment</div><div className="v">{d.awaitingPayment}</div></Link>
            <Link href="/admin/orders?status=cancelled&paymentStatus=paid" className="adm-card adm-kpi"><div className="l">Needs refund</div><div className="v" style={{ color: d.needsRefund ? 'var(--bad)' : undefined }}>{d.needsRefund}</div></Link>
          </div>
          <div className="adm-card">
            <strong>Revenue per day</strong>
            <div className="adm-bars" style={{ marginTop: 12 }}>
              {d.series.map((s) => <div key={s.day} style={{ height: `${(s.revenue / max) * 100}%` }} title={`${s.day}: ${money(s.revenue)} · ${s.orders} orders`} />)}
            </div>
          </div>
          <div className="adm-two">
            <div className="adm-card">
              <strong>Recent orders</strong>
              <div className="adm-scroll"><table className="adm-tbl"><tbody>
                {d.recentOrders.map((o) => (
                  <tr key={o.id}>
                    <td><Link href={`/admin/orders/${o.id}`}>{orderNo(o.number)}</Link></td>
                    <td>{o.customerName}</td><td>{money(o.total)}</td>
                    <td><Badge v={o.status} /></td><td>{fmtDate(o.createdAt)}</td>
                  </tr>
                ))}
                {!d.recentOrders.length && <tr><td className="adm-empty">No orders yet</td></tr>}
              </tbody></table></div>
            </div>
            <div className="adm-grid">
              <div className="adm-card">
                <strong>Top products</strong>
                {d.topProducts.map((p) => <div key={p.name} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}><span>{p.name}</span><span>{p.units} · {money(p.revenue)}</span></div>)}
                {!d.topProducts.length && <div className="adm-empty">No sales yet</div>}
              </div>
              <div className="adm-card">
                <strong>Low stock</strong>
                {d.lowStock.map((s) => <Link key={s.sku} href={`/admin/products/${s.productId}`} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}><span>{s.name} ({s.color})</span><Badge v={s.stock === 0 ? 'failed' : 'pending'} label={`${s.stock} left`} /></Link>)}
                {!d.lowStock.length && <div className="adm-empty">All stocked up</div>}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
