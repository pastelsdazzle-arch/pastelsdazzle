'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Download, MessageCircle, Phone, Users } from 'lucide-react';
import { act, api, Badge, Check, confirmDo, Empty, Field, fmtDate, LoadError, Loading, money, OrderBadge, orderNo, PageHead, Pager, PayBadge, qs, SearchBox, useDebounced, useFetch } from './ui';

interface Row { id: string; name: string; email: string | null; phone: string | null; isBlocked: boolean; ordersCount: number; totalSpent: number; lastOrderAt: string | null; createdAt: string }

export function CustomersList() {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('newest');
  const [blocked, setBlocked] = useState('');
  const dq = useDebounced(q);
  const f = { q: dq, sort, blocked };
  const { data, error, loading, reload } = useFetch<{ rows: Row[]; total: number; pages: number }>(`/api/admin/customers?${qs({ ...f, page, perPage: 20 })}`);
  return (
    <>
      <PageHead title="Customers" sub="Everyone who has ordered from you"><a className="adm-btn" href={`/api/admin/customers/export?${qs(f)}`}><Download size={16} /> Download list</a></PageHead>
      <div className="adm-card flush">
        <div className="adm-bar">
          <SearchBox placeholder="Search name, phone or email" value={q} onChange={(v) => { setQ(v); setPage(1); }} />
          <select className="adm-sel" aria-label="Sort by" value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}><option value="newest">Newest first</option><option value="spent">Spent the most</option><option value="orders">Most orders</option></select>
          <select className="adm-sel" aria-label="Show" value={blocked} onChange={(e) => { setBlocked(e.target.value); setPage(1); }}><option value="">All customers</option><option value="false">Not blocked</option><option value="true">Blocked</option></select>
        </div>
        {error && <LoadError message={error} retry={reload} />}
        {!data ? loading && <Loading /> : data.rows.length ? (
          <div className={`adm-scroll ${loading ? 'adm-dim' : ''}`}>
            <table className="adm-tbl cards">
              <thead><tr><th>Customer</th><th>Phone</th><th className="r">Orders</th><th>Last order</th><th className="r">Spent</th></tr></thead>
              <tbody>
                {data.rows.map((c) => (
                  <tr key={c.id} className="click" onClick={() => router.push(`/admin/customers/${c.id}`)}>
                    <td className="lead"><div><Link className="ttl" href={`/admin/customers/${c.id}`} onClick={(e) => e.stopPropagation()}>{c.name}</Link> {c.isBlocked && <Badge tone="bad">Blocked</Badge>}<div className="adm-sub" style={{ overflowWrap: 'anywhere' }}>{c.email ?? 'No email'}</div></div></td>
                    <td data-l="Phone" className="adm-num">{c.phone ?? 'None'}</td>
                    <td data-l="Orders" className="r">{c.ordersCount}</td>
                    <td data-l="Last order">{c.lastOrderAt ? fmtDate(c.lastOrderAt, false) : 'None yet'}</td>
                    <td data-l="Spent" className="r adm-num"><b>{money(c.totalSpent)}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty icon={Users} title={dq || blocked ? 'No customers match' : 'No customers yet'}>{dq || blocked ? 'Try a different word or filter.' : 'Customers are added by themselves when they order.'}</Empty>}
        {data && <Pager page={page} pages={data.pages} total={data.total} noun="customer" onPage={setPage} />}
      </div>
    </>
  );
}

interface Detail {
  customer: { id: string; name: string; email: string | null; phone: string | null; notes: string; isBlocked: boolean; ordersCount: number; totalSpent: number; createdAt: string };
  addresses: { id: string; name: string; line1: string; line2: string; city: string; state: string; pincode: string; phone: string; isDefault: boolean }[];
  orders: { id: string; number: number; createdAt: string; status: string; paymentStatus: string; total: number }[];
}

export function CustomerDetail({ id }: { id: string }) {
  const { data, error, loading, reload } = useFetch<Detail>(`/api/admin/customers/${id}`);
  const [notes, setNotes] = useState<string | null>(null);
  const back = { href: '/admin/customers', label: 'All customers' };
  if (!data) return <><PageHead title="Customer" back={back} />{error ? <LoadError message={error} retry={reload} /> : loading && <div className="adm-card"><Loading /></div>}</>;
  const c = data.customer;
  const patch = async (body: object, ok: string) => { if (await act(() => api(`/api/admin/customers/${id}`, { method: 'PATCH', body }), ok)) reload(); };
  const block = async (v: boolean) => {
    if (v && !(await confirmDo({ title: `Block ${c.name}?`, body: 'They will not be able to place new orders. Their past orders are not changed.', yes: 'Block customer', danger: true }))) return;
    await patch({ isBlocked: v }, v ? 'Customer blocked' : 'Customer unblocked');
  };
  return (
    <>
      <PageHead title={c.name} back={back} sub={`Customer since ${fmtDate(c.createdAt, false)}`}>{c.isBlocked && <Badge tone="bad">Blocked</Badge>}</PageHead>
      <div className="adm-two">
        <section className="adm-card flush">
          <div className="adm-chd" style={{ padding: '18px 16px 0' }}><h2>Orders</h2><span className="adm-mute">{c.ordersCount} {c.ordersCount === 1 ? 'order' : 'orders'}, {money(c.totalSpent)} spent</span></div>
          {data.orders.length ? (
            <table className="adm-tbl cards">
              <thead><tr><th>Order</th><th>Status</th><th>Payment</th><th className="r">Total</th></tr></thead>
              <tbody>
                {data.orders.map((o) => (
                  <tr key={o.id}>
                    <td className="lead"><div><Link className="ttl" href={`/admin/orders/${o.id}`}>{orderNo(o.number)}</Link><div className="adm-sub">{fmtDate(o.createdAt)}</div></div></td>
                    <td data-l="Status"><OrderBadge status={o.status} /></td><td data-l="Payment"><PayBadge status={o.paymentStatus} /></td><td data-l="Total" className="r adm-num">{money(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <Empty small title="No orders" />}
        </section>
        <div className="adm-grid">
          <section className="adm-card">
            <h2>Contact</h2>
            <div className="adm-info" style={{ marginTop: 8 }}>{c.email ? <a className="adm-link" href={`mailto:${c.email}`} style={{ overflowWrap: 'anywhere' }}>{c.email}</a> : <span className="adm-mute">No email</span>}<span>{c.phone ?? <span className="adm-mute">No phone</span>}</span></div>
            {c.phone && (
              <div className="adm-btns">
                <a className="adm-btn sm" href={`tel:+91${c.phone}`}><Phone size={15} /> Call</a>
                <a className="adm-btn sm" href={`https://wa.me/91${c.phone}`} target="_blank" rel="noreferrer noopener"><MessageCircle size={15} /> WhatsApp</a>
              </div>
            )}
          </section>
          <section className="adm-card">
            <h2>Addresses</h2>
            {data.addresses.length ? (
              <div className="adm-list">{data.addresses.map((a) => <div key={a.id}><span><b>{a.name}</b><span className="adm-sub">{[a.line1, a.line2, a.city, `${a.state} ${a.pincode}`].filter(Boolean).join(', ')}</span></span>{a.isDefault && data.addresses.length > 1 && <Badge>Main</Badge>}</div>)}</div>
            ) : <p className="adm-sub" style={{ marginTop: 6 }}>No saved addresses.</p>}
          </section>
          <section className="adm-card">
            <Field label="Private note" hint="Only you can see this."><textarea className="adm-ta" value={notes ?? c.notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} /></Field>
            <button type="button" className="adm-btn sm" style={{ marginTop: 10 }} disabled={notes === null || notes === c.notes} onClick={() => patch({ notes }, 'Note saved')}>Save note</button>
          </section>
          <section className="adm-card"><Check label="Block this customer" hint="They cannot place new orders." checked={c.isBlocked} onChange={block} /></section>
        </div>
      </div>
    </>
  );
}
