'use client';
import Link from 'next/link';
import { useState } from 'react';
import { act, api, Badge, Field, fmtDate, Modal, money, orderNo, PageHead, Pager, qs, useDebounced, useFetch } from './ui';

const STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];

interface Row { id: string; number: number; createdAt: string; customerName: string; email: string | null; phone: string; total: number; status: string; paymentStatus: string; paymentMethod: string; itemCount: number }

export function OrdersList({ initialStatus = '', initialPayment = '' }: { initialStatus?: string; initialPayment?: string }) {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState(initialStatus);
  const [paymentStatus, setPay] = useState(initialPayment);
  const [method, setMethod] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const dq = useDebounced(q);
  const filters = { q: dq, status, paymentStatus, paymentMethod: method, from, to };
  const { data, error, loading } = useFetch<{ rows: Row[]; total: number; pages: number }>(`/api/admin/orders?${qs({ ...filters, page, perPage: 20 })}`);
  const reset = (set: (v: string) => void) => (v: string) => { set(v); setPage(1); };
  return (
    <>
      <PageHead title="Orders">
        <a className="adm-btn" href={`/api/admin/orders/export?${qs(filters)}`}>Export CSV</a>
      </PageHead>
      <div className="adm-bar">
        <input className="adm-in" placeholder="Search # / name / email / phone" value={q} onChange={(e) => reset(setQ)(e.target.value)} />
        <select className="adm-sel" value={status} onChange={(e) => reset(setStatus)(e.target.value)}><option value="">All statuses</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
        <select className="adm-sel" value={paymentStatus} onChange={(e) => reset(setPay)(e.target.value)}><option value="">Any payment</option>{['pending', 'paid', 'failed', 'refunded'].map((s) => <option key={s}>{s}</option>)}</select>
        <select className="adm-sel" value={method} onChange={(e) => reset(setMethod)(e.target.value)}><option value="">Any method</option><option value="razorpay">Online</option><option value="cod">COD</option></select>
        <input className="adm-in" type="date" value={from} onChange={(e) => reset(setFrom)(e.target.value)} aria-label="From" />
        <input className="adm-in" type="date" value={to} onChange={(e) => reset(setTo)(e.target.value)} aria-label="To" />
      </div>
      <div className="adm-card adm-scroll">
        {error && <div className="adm-err">{error}</div>}
        <table className="adm-tbl">
          <thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th><th>Payment</th></tr></thead>
          <tbody>
            {data?.rows.map((o) => (
              <tr key={o.id} className="click" onClick={() => (window.location.href = `/admin/orders/${o.id}`)}>
                <td><Link href={`/admin/orders/${o.id}`}>{orderNo(o.number)}</Link></td>
                <td>{fmtDate(o.createdAt)}</td>
                <td>{o.customerName}<div style={{ color: 'var(--mute)', fontSize: 12 }}>{o.email ?? `${o.phone} · no email`}</div></td>
                <td>{o.itemCount}</td><td>{money(o.total)}</td>
                <td><Badge v={o.status} /></td>
                <td><Badge v={o.paymentStatus} /> <span style={{ color: 'var(--mute)', fontSize: 12 }}>{o.paymentMethod === 'cod' ? 'COD' : 'Online'}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && !data?.rows.length && <div className="adm-empty">No orders match</div>}
      </div>
      {data && <Pager page={page} pages={data.pages} total={data.total} onPage={setPage} />}
    </>
  );
}

interface Detail {
  order: {
    id: string; number: number; email: string | null; phone: string; status: string; paymentStatus: string; paymentMethod: string;
    subtotal: number; shippingFee: number; discount: number; couponCode: string | null; total: number;
    shippingAddress: { name: string; phone: string; line1: string; line2?: string; city: string; state: string; pincode: string };
    razorpayPaymentId: string | null; carrier: string | null; trackingNumber: string | null; trackingUrl: string | null;
    customerNote: string; adminNote: string; createdAt: string; paidAt: string | null;
  };
  items: { id: string; name: string; colorName: string; sku: string; quantity: number; unitPrice: number; lineTotal: number; imageUrl: string | null }[];
  events: { id: string; type: string; fromStatus: string | null; toStatus: string | null; note: string; actor: string; createdAt: string }[];
  customer: { id: string; name: string; email: string | null; isBlocked: boolean } | null;
}

const HR = <hr style={{ border: 0, borderTop: '1px solid var(--line)', margin: '12px 0' }} />;

export function OrderDetail({ id }: { id: string }) {
  const { data, error, reload } = useFetch<Detail>(`/api/admin/orders/${id}`);
  const [ship, setShip] = useState(false);
  const [carrier, setCarrier] = useState('');
  const [tracking, setTracking] = useState('');
  const [trackUrl, setTrackUrl] = useState('');
  const [note, setNote] = useState<string | null>(null);
  if (error) return <div className="adm-err">{error}</div>;
  if (!data) return <div className="adm-empty">Loading…</div>;
  const { order: o, items, events, customer } = data;
  const run = async (body: object, ok: string, confirm?: string) => {
    if (confirm && !window.confirm(confirm)) return;
    if (await act(() => api(`/api/admin/orders/${id}/actions`, { method: 'POST', body }), ok)) { setShip(false); reload(); }
  };
  const a = o.shippingAddress;
  const s = o.status;
  return (
    <>
      <PageHead title={`Order ${orderNo(o.number)}`}>
        <Link className="adm-btn" href="/admin/orders">← Orders</Link>
        {s === 'confirmed' && <button className="adm-btn" onClick={() => run({ action: 'status', status: 'processing' }, 'Marked processing')}>Start processing</button>}
        {(s === 'confirmed' || s === 'processing') && <button className="adm-btn pri" onClick={() => setShip(true)}>Mark shipped</button>}
        {s === 'shipped' && <button className="adm-btn pri" onClick={() => run({ action: 'status', status: 'delivered' }, 'Marked delivered')}>Mark delivered</button>}
        {o.paymentStatus === 'pending' && s !== 'cancelled' && <button className="adm-btn" onClick={() => run({ action: 'mark-paid' }, 'Marked paid', 'Mark this order as paid?')}>Mark paid</button>}
        {['pending', 'confirmed', 'processing'].includes(s) && <button className="adm-btn dng" onClick={() => run({ action: 'cancel' }, 'Order cancelled', 'Cancel this order and return the stock?')}>Cancel</button>}
        {o.paymentStatus === 'paid' && ['cancelled', 'delivered', 'shipped'].includes(s) && <button className="adm-btn dng" onClick={() => run({ action: 'refund' }, 'Refund recorded', `Refund ${money(o.total)}? ${o.paymentMethod === 'razorpay' ? 'This sends the refund via Razorpay.' : 'Record that you refunded manually.'}`)}>Refund</button>}
      </PageHead>
      <div className="adm-two">
        <div className="adm-grid">
          <div className="adm-card adm-scroll">
            <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}><Badge v={o.status} /><Badge v={o.paymentStatus} /><Badge v="inactive" label={o.paymentMethod === 'cod' ? 'COD' : 'Online'} /></div>
            <table className="adm-tbl"><thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead><tbody>
              {items.map((i) => <tr key={i.id}><td>{i.name}<div style={{ color: 'var(--mute)', fontSize: 12 }}>{i.colorName} · {i.sku}</div></td><td>{i.quantity}</td><td>{money(i.unitPrice)}</td><td>{money(i.lineTotal)}</td></tr>)}
            </tbody></table>
            <div style={{ textAlign: 'right', marginTop: 12, lineHeight: 1.8 }}>
              Subtotal {money(o.subtotal)}<br />
              {o.discount > 0 && <>Discount{o.couponCode ? ` (${o.couponCode})` : ''} −{money(o.discount)}<br /></>}
              Shipping {money(o.shippingFee)}<br /><strong>Total {money(o.total)}</strong>
            </div>
          </div>
          <div className="adm-card">
            <strong>Timeline</strong>
            <ul className="adm-tl" style={{ marginTop: 8 }}>
              {events.map((e) => <li key={e.id}><b>{e.type.replace('_', ' ')}</b>{e.toStatus ? ` → ${e.toStatus}` : ''} <span style={{ color: 'var(--mute)' }}>· {e.actor} · {fmtDate(e.createdAt)}</span>{e.note && <div style={{ color: 'var(--mute)' }}>{e.note}</div>}</li>)}
            </ul>
          </div>
        </div>
        <div className="adm-grid" style={{ alignContent: 'start' }}>
          <div className="adm-card" style={{ lineHeight: 1.7 }}>
            <strong>Customer</strong><br />
            {customer ? <Link href={`/admin/customers/${customer.id}`}>{customer.name}</Link> : a.name}{customer?.isBlocked && ' (blocked)'}<br />
            {o.email && <>{o.email}<br /></>}
            <a href={`tel:+91${o.phone}`}>{o.phone}</a> · <a href={`https://wa.me/91${o.phone}`} target="_blank" rel="noreferrer noopener">WhatsApp</a>
            {!o.email && <div className="adm-note">No email given, so this customer gets no automatic updates. Please call or WhatsApp them when you ship or cancel.</div>}
            {HR}
            <strong>Ship to</strong><br />{a.name}<br />{a.line1}{a.line2 ? `, ${a.line2}` : ''}<br />{a.city}, {a.state} {a.pincode}
            {o.customerNote && <>{HR}<strong>Customer note</strong><br />{o.customerNote}</>}
            {(o.trackingNumber || o.carrier) && <>{HR}<strong>Shipment</strong><br />{o.carrier} {o.trackingNumber} {o.trackingUrl && <a href={o.trackingUrl} target="_blank" rel="noreferrer noopener">track</a>}</>}
            {o.razorpayPaymentId && <><br /><span style={{ color: 'var(--mute)', fontSize: 12 }}>Razorpay {o.razorpayPaymentId}</span></>}
          </div>
          <div className="adm-card">
            <Field label="Internal note">
              <textarea className="adm-ta" defaultValue={o.adminNote} onChange={(e) => setNote(e.target.value)} maxLength={2000} />
            </Field>
            <button className="adm-btn sm" style={{ marginTop: 8 }} disabled={note === null} onClick={() => run({ action: 'note', adminNote: note ?? '' }, 'Note saved')}>Save note</button>
          </div>
        </div>
      </div>
      {ship && (
        <Modal title="Mark as shipped" onClose={() => setShip(false)}>
          <div className="adm-grid">
            <Field label="Carrier"><input className="adm-in" value={carrier} onChange={(e) => setCarrier(e.target.value)} maxLength={60} /></Field>
            <Field label="Tracking number"><input className="adm-in" value={tracking} onChange={(e) => setTracking(e.target.value)} maxLength={80} /></Field>
            <Field label="Tracking link (optional)"><input className="adm-in" value={trackUrl} onChange={(e) => setTrackUrl(e.target.value)} placeholder="https://" /></Field>
          </div>
          <div className="adm-actions">
            <button className="adm-btn" onClick={() => setShip(false)}>Close</button>
            <button className="adm-btn pri" onClick={() => run({ action: 'status', status: 'shipped', carrier, trackingNumber: tracking, trackingUrl: trackUrl }, 'Marked shipped')}>Confirm shipped</button>
          </div>
        </Modal>
      )}
    </>
  );
}
