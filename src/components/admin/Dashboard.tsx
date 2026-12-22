'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Check, ChevronRight, Clock, Package, PackageOpen, RotateCcw, ShoppingBag, TriangleAlert, type LucideIcon } from 'lucide-react';
import { Badge, Empty, fmtDate, LoadError, Loading, money, OrderBadge, orderNo, PageHead, useFetch } from './ui';

interface Day { day: string; revenue: number; orders: number }
interface D {
  days: number; revenue: number; revenuePrev: number; orders: number; ordersPrev: number; aov: number;
  newCustomers: number; newCustomersPrev: number; toFulfil: number; awaitingPayment: number; needsRefund: number;
  series: Day[];
  topProducts: { name: string; units: number; revenue: number }[];
  lowStock: { productId: string; name: string; color: string; sku: string; stock: number }[];
  recentOrders: { id: string; number: number; customerName: string; total: number; status: string; paymentStatus: string; createdAt: string }[];
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const dayName = (d: string) => new Date(`${d}T12:00:00+05:30`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });

/** Round axis steps: 0 / 5 / 10, 0 / 20,000 / 40,000 … always whole numbers. */
function axis(max: number): number[] {
  const rough = Math.max(max, 1) / 4;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, ([1, 2, 5, 10].find((m) => m * pow >= rough) ?? 10) * pow);
  return Array.from({ length: Math.ceil(Math.max(max, 1) / step) + 1 }, (_, i) => i * step);
}
const short = (n: number) => (n >= 100000 ? `${+(n / 100000).toFixed(2)}L` : n >= 1000 ? `${+(n / 1000).toFixed(1)}K` : String(n));

function SalesChart({ series }: { series: Day[] }) {
  const [by, setBy] = useState<'revenue' | 'orders'>('revenue');
  const [at, setAt] = useState<number | null>(null);
  const isMoney = by === 'revenue';
  const val = (s: Day) => (isMoney ? s.revenue / 100 : s.orders);
  const ticks = axis(Math.max(0, ...series.map(val)));
  const top = ticks[ticks.length - 1]!;
  const hot = at === null ? null : series[at];
  const marks = [0, Math.floor((series.length - 1) / 2), series.length - 1];
  const describe = (s: Day) => `${money(s.revenue)} from ${plural(s.orders, 'order')}`;
  return (
    <section className="adm-card">
      <div className="adm-chd">
        <div>
          <h2>{isMoney ? 'Sales per day' : 'Orders per day'}</h2>
          <p className="adm-sub">{isMoney ? 'Paid orders, by the day they were placed' : 'All orders except cancelled ones'}</p>
        </div>
        <div className="adm-seg" role="group" aria-label="Show">
          <button type="button" className={isMoney ? 'on' : ''} aria-pressed={isMoney} onClick={() => setBy('revenue')}>Sales</button>
          <button type="button" className={isMoney ? '' : 'on'} aria-pressed={!isMoney} onClick={() => setBy('orders')}>Orders</button>
        </div>
      </div>
      <div className="adm-chart" style={{ paddingTop: 26 }} onMouseLeave={() => setAt(null)}>
        <div className="y" aria-hidden="true">
          {ticks.map((t) => <span key={t} style={{ bottom: `${(t / top) * 100}%` }}>{isMoney ? `₹${short(t)}` : t}</span>)}
        </div>
        <div className="plot">
          {ticks.slice(1).map((t) => <i key={t} style={{ bottom: `${(t / top) * 100}%` }} />)}
          <div className="cols">
            {series.map((s, i) => (
              <button key={s.day} type="button" aria-label={`${dayName(s.day)}: ${describe(s)}`} onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)} onClick={() => setAt(i)}>
                <span style={{ height: `${(val(s) / top) * 100}%` }} />
              </button>
            ))}
          </div>
          {hot && at !== null && (
            <div className="adm-tip" style={{ left: `${Math.min(88, Math.max(12, ((at + 0.5) / series.length) * 100))}%` }}>
              <b>{isMoney ? money(hot.revenue) : plural(hot.orders, 'order')}</b>
              <span>{dayName(hot.day)} · {isMoney ? plural(hot.orders, 'order') : money(hot.revenue)}</span>
            </div>
          )}
        </div>
        <div className="x" aria-hidden="true">{marks.map((m, i) => <span key={i}>{series[m] && dayName(series[m].day)}</span>)}</div>
      </div>
      <details className="adm-more">
        <summary>See the numbers</summary>
        <div className="adm-scroll">
          <table className="adm-tbl">
            <thead><tr><th>Day</th><th className="r">Orders</th><th className="r">Sales</th></tr></thead>
            <tbody>{[...series].reverse().map((s) => <tr key={s.day}><td>{dayName(s.day)}</td><td className="r adm-num">{s.orders}</td><td className="r adm-num">{money(s.revenue)}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

function Kpi({ label, value, now, before, days }: { label: string; value: string; now?: number; before?: number; days: number }) {
  const compare = now !== undefined && before !== undefined;
  const up = compare && now >= before;
  return (
    <div className="adm-card adm-kpi">
      <div className="l">{label}</div>
      <div className="v">{value}</div>
      <div className="d">
        {!compare ? 'per order, on average' : before === 0 || now === before ? (now === before ? `Same as the ${days} days before` : `None in the ${days} days before`) : (
          <>
            <b className={up ? 'up' : 'down'}>
              {up ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
              {Math.abs(Math.round(((now - before) / before) * 100))}% {up ? 'up' : 'down'}
            </b>
            on the {days} days before
          </>
        )}
      </div>
    </div>
  );
}

function Todo({ href, icon: Icon, tone, title, sub }: { href: string; icon: LucideIcon; tone: string; title: string; sub: string }) {
  return (
    <Link href={href}>
      <span className={`i ${tone}`}><Icon size={20} /></span>
      <span><b>{title}</b><span className="adm-sub">{sub}</span></span>
      <ChevronRight size={18} className="go" />
    </Link>
  );
}

export function Dashboard() {
  const [days, setDays] = useState(30);
  const { data: d, error, loading, reload } = useFetch<D>(`/api/admin/dashboard?days=${days}`);
  const soldOut = d?.lowStock.filter((s) => s.stock === 0).length ?? 0;
  const quiet = d && !d.toFulfil && !d.needsRefund && !d.awaitingPayment && !d.lowStock.length;
  return (
    <>
      <PageHead title="Home" sub={new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' })} />
      {error && <LoadError message={error} retry={reload} />}
      {!d ? loading && <div className="adm-card"><Loading rows={8} /></div> : (
        <div className="adm-grid">
          <section className="adm-card">
            {quiet ? (
              <div className="adm-allok">
                <span className="i"><Check size={20} /></span>
                <div><h2>You are all caught up</h2><p className="adm-sub">No orders to send, no refunds waiting, and every bag is in stock.</p></div>
              </div>
            ) : (
              <>
                <div className="adm-chd"><h2>To do now</h2></div>
                <div className="adm-todo">
                  {d.toFulfil > 0 && <Todo href="/admin/orders?status=to_ship" icon={Package} tone="b-info" title={`${plural(d.toFulfil, 'order')} to send`} sub="Paid. Pack and ship." />}
                  {d.needsRefund > 0 && <Todo href="/admin/orders?status=cancelled&paymentStatus=paid" icon={RotateCcw} tone="b-bad" title={`${plural(d.needsRefund, 'refund')} to give`} sub="Cancelled after payment" />}
                  {d.awaitingPayment > 0 && <Todo href="/admin/orders?status=pending" icon={Clock} tone="b-warn" title={`${plural(d.awaitingPayment, 'order')} not paid yet`} sub="Closes itself if not paid" />}
                  {d.lowStock.length > 0 && <Todo href="/admin/products?stock=low" icon={TriangleAlert} tone="b-warn" title={`${plural(d.lowStock.length, 'colour')} running low`} sub={soldOut ? `${soldOut} sold out` : 'Add stock soon'} />}
                </div>
              </>
            )}
          </section>

          <div className="adm-chd" style={{ margin: '6px 0 -4px' }}>
            <h2 className="adm-ct">How the shop is doing</h2>
            <div className="adm-seg" role="group" aria-label="Period">
              {[7, 30, 90].map((n) => <button key={n} type="button" className={days === n ? 'on' : ''} aria-pressed={days === n} onClick={() => setDays(n)}>{n} days</button>)}
            </div>
          </div>
          <div className={`adm-grid ${loading ? 'adm-dim' : ''}`} aria-busy={loading}>
            <div className="adm-kpis">
              <Kpi label="Sales" value={money(d.revenue)} now={d.revenue} before={d.revenuePrev} days={d.days} />
              <Kpi label="Orders" value={String(d.orders)} now={d.orders} before={d.ordersPrev} days={d.days} />
              <Kpi label="Average order" value={money(Math.round(d.aov / 100) * 100)} days={d.days} />
              <Kpi label="New customers" value={String(d.newCustomers)} now={d.newCustomers} before={d.newCustomersPrev} days={d.days} />
            </div>
            <SalesChart series={d.series} />
          </div>

          <div className="adm-two">
            <section className="adm-card flush">
              <div className="adm-chd" style={{ padding: '18px 16px 0' }}><h2>Latest orders</h2><Link className="adm-link" href="/admin/orders">See all orders</Link></div>
              {d.recentOrders.length ? (
                <table className="adm-tbl cards">
                  <thead><tr><th>Order</th><th>Customer</th><th>Status</th><th className="r">Total</th></tr></thead>
                  <tbody>
                    {d.recentOrders.map((o) => (
                      <tr key={o.id}>
                        <td className="lead"><div><Link className="ttl" href={`/admin/orders/${o.id}`}>{orderNo(o.number)}</Link><div className="adm-sub">{fmtDate(o.createdAt)}</div></div></td>
                        <td data-l="Customer">{o.customerName}</td>
                        <td data-l="Status"><OrderBadge status={o.status} /></td>
                        <td data-l="Total" className="r adm-num">{money(o.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <Empty icon={PackageOpen} title="No orders yet">New orders will show here as soon as they are placed.</Empty>}
            </section>
            <div className="adm-grid">
              <section className="adm-card">
                <h2>Best sellers</h2>
                <p className="adm-sub">Last {d.days} days</p>
                {d.topProducts.length ? (
                  <div className="adm-list">{d.topProducts.map((p) => <div key={p.name}><span><b>{p.name}</b><span className="adm-sub">{p.units} sold</span></span><span className="adm-num">{money(p.revenue)}</span></div>)}</div>
                ) : <Empty small icon={ShoppingBag} title="No sales in this period" />}
              </section>
              <section className="adm-card">
                <h2>Running low</h2>
                {d.lowStock.length ? (
                  <div className="adm-list">{d.lowStock.map((s) => <Link key={s.sku} href={`/admin/products/${s.productId}`}><span><b>{s.name}</b><span className="adm-sub">{s.color}</span></span><Badge tone={s.stock === 0 ? 'bad' : 'warn'}>{s.stock === 0 ? 'Sold out' : `${s.stock} left`}</Badge></Link>)}</div>
                ) : <p className="adm-sub" style={{ marginTop: 6 }}>Every bag has enough stock.</p>}
              </section>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
