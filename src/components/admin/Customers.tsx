'use client';
import Link from 'next/link';
import { useState } from 'react';
import { act, api, Badge, Check, Field, fmtDate, money, orderNo, PageHead, Pager, qs, useDebounced, useFetch } from './ui';

interface Row { id: string; name: string; email: string | null; phone: string | null; isBlocked: boolean; ordersCount: number; totalSpent: number; lastOrderAt: string | null; createdAt: string }

export function CustomersList() {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('newest');
  const [blocked, setBlocked] = useState('');
  const dq = useDebounced(q);
  const f = { q: dq, sort, blocked };
  const { data, error, loading } = useFetch<{ rows: Row[]; total: number; pages: number }>(`/api/admin/customers?${qs({ ...f, page, perPage: 20 })}`);
  return (
    <>
      <PageHead title="Customers"><a className="adm-btn" href={`/api/admin/customers/export?${qs(f)}`}>Export CSV</a></PageHead>
      <div className="adm-bar">
        <input className="adm-in" placeholder="Search name / email / phone" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        <select className="adm-sel" value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}><option value="newest">Newest</option><option value="spent">Top spenders</option><option value="orders">Most orders</option></select>
        <select className="adm-sel" value={blocked} onChange={(e) => { setBlocked(e.target.value); setPage(1); }}><option value="">All</option><option value="true">Blocked</option><option value="false">Not blocked</option></select>
      </div>
      <div className="adm-card adm-scroll">
        {error && <div className="adm-err">{error}</div>}
        <table className="adm-tbl"><thead><tr><th>Customer</th><th>Phone</th><th>Orders</th><th>Spent</th><th>Last order</th><th>Joined</th></tr></thead><tbody>
          {data?.rows.map((c) => (
            <tr key={c.id} className="click" onClick={() => (window.location.href = `/admin/customers/${c.id}`)}>
              <td><Link href={`/admin/customers/${c.id}`}>{c.name}</Link> {c.isBlocked && <Badge v="failed" label="blocked" />}<div style={{ color: 'var(--mute)', fontSize: 12 }}>{c.email ?? 'No email'}</div></td>
              <td>{c.phone ?? '—'}</td><td>{c.ordersCount}</td><td>{money(c.totalSpent)}</td><td>{fmtDate(c.lastOrderAt, false)}</td><td>{fmtDate(c.createdAt, false)}</td>
            </tr>
          ))}
        </tbody></table>
        {!loading && !data?.rows.length && <div className="adm-empty">No customers yet</div>}
      </div>
      {data && <Pager page={page} pages={data.pages} total={data.total} onPage={setPage} />}
    </>
  );
}

interface Detail {
  customer: { id: string; name: string; email: string | null; phone: string | null; notes: string; isBlocked: boolean; ordersCount: number; totalSpent: number; createdAt: string };
  addresses: { id: string; name: string; line1: string; line2: string; city: string; state: string; pincode: string; phone: string; isDefault: boolean }[];
  orders: { id: string; number: number; createdAt: string; status: string; paymentStatus: string; total: number }[];
}

export function CustomerDetail({ id }: { id: string }) {
  const { data, error, reload } = useFetch<Detail>(`/api/admin/customers/${id}`);
  const [notes, setNotes] = useState<string | null>(null);
  if (error) return <div className="adm-err">{error}</div>;
  if (!data) return <div className="adm-empty">Loading…</div>;
  const c = data.customer;
  const patch = async (body: object, ok: string) => { if (await act(() => api(`/api/admin/customers/${id}`, { method: 'PATCH', body }), ok)) reload(); };
  return (
    <>
      <PageHead title={c.name}><Link className="adm-btn" href="/admin/customers">← Customers</Link></PageHead>
      <div className="adm-two">
        <div className="adm-card adm-scroll">
          <strong>Orders ({c.ordersCount}) · {money(c.totalSpent)} spent</strong>
          <table className="adm-tbl"><tbody>
            {data.orders.map((o) => <tr key={o.id}><td><Link href={`/admin/orders/${o.id}`}>{orderNo(o.number)}</Link></td><td>{fmtDate(o.createdAt)}</td><td>{money(o.total)}</td><td><Badge v={o.status} /></td><td><Badge v={o.paymentStatus} /></td></tr>)}
          </tbody></table>
          {!data.orders.length && <div className="adm-empty">No orders</div>}
        </div>
        <div className="adm-grid" style={{ alignContent: 'start' }}>
          <div className="adm-card" style={{ lineHeight: 1.7 }}>
            {c.email ?? 'No email'}<br />{c.phone ?? 'No phone'}<br />Joined {fmtDate(c.createdAt, false)}
            <div style={{ marginTop: 10 }}>
              <Check label="Block this customer from ordering" checked={c.isBlocked} onChange={(v) => patch({ isBlocked: v }, v ? 'Customer blocked' : 'Customer unblocked')} />
            </div>
          </div>
          <div className="adm-card">
            <Field label="Notes (internal)"><textarea className="adm-ta" defaultValue={c.notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} /></Field>
            <button className="adm-btn sm" style={{ marginTop: 8 }} disabled={notes === null} onClick={() => patch({ notes }, 'Notes saved')}>Save notes</button>
          </div>
          <div className="adm-card">
            <strong>Addresses</strong>
            {data.addresses.map((a) => <div key={a.id} style={{ padding: '8px 0', borderTop: '1px solid var(--line)', marginTop: 8 }}>{a.name} {a.isDefault && <Badge v="active" label="default" />}<br />{a.line1}{a.line2 ? `, ${a.line2}` : ''}, {a.city}, {a.state} {a.pincode}</div>)}
          </div>
        </div>
      </div>
    </>
  );
}
