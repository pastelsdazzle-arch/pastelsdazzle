'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Ban, Check, Copy, Download, MessageCircle, PackageCheck, PackageOpen, Phone, RotateCcw, Truck, Wallet } from 'lucide-react';
import {
  act, api, confirmDo, Empty, Field, fmtDate, LoadError, Loading, Modal, money, OrderBadge, orderNo, orderStatusName, PageHead, Pager, PayBadge, qs, SearchBox, Thumb, toast, useDebounced, useFetch,
} from './ui';

interface Row { id: string; number: number; createdAt: string; customerName: string; email: string | null; phone: string; total: number; status: string; paymentStatus: string; itemCount: number }
interface List { rows: Row[]; total: number; pages: number; counts: { to_ship: number; pending: number; refund: number } }

const TABS = [
  { key: 'all', label: 'All', status: '', pay: '' },
  { key: 'to_ship', label: 'To send', status: 'to_ship', pay: '' },
  { key: 'pending', label: 'Awaiting payment', status: 'pending', pay: '' },
  { key: 'shipped', label: 'Shipped', status: 'shipped', pay: '' },
  { key: 'delivered', label: 'Delivered', status: 'delivered', pay: '' },
  { key: 'cancelled', label: 'Cancelled', status: 'cancelled', pay: '' },
  { key: 'refund', label: 'Refund due', status: 'cancelled', pay: 'paid' },
] as const;

export function OrdersList({ initialStatus = '', initialPayment = '' }: { initialStatus?: string; initialPayment?: string }) {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>(
    () => (TABS.find((t) => t.status === initialStatus && t.pay === initialPayment) ?? TABS.find((t) => t.status && t.status === initialStatus) ?? TABS[0]).key
  );
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const dq = useDebounced(q);
  const view = TABS.find((t) => t.key === tab)!;
  const filters = { q: dq, status: view.status, paymentStatus: view.pay, from, to };
  const { data, error, loading, reload } = useFetch<List>(`/api/admin/orders?${qs({ ...filters, page, perPage: 20 })}`);
  const count = (k: string) => (k === 'to_ship' || k === 'pending' || k === 'refund' ? data?.counts[k] : undefined);
  const filtered = !!(dq || from || to);
  return (
    <>
      <PageHead title="Orders" sub="Pack, send and follow every order">
        <a className="adm-btn" href={`/api/admin/orders/export?${qs(filters)}`}><Download size={16} /> Download list</a>
      </PageHead>
      <div className="adm-card flush">
        <div className="adm-tabs" role="group" aria-label="Show orders">
          {TABS.map((t) => (
            <button key={t.key} type="button" className={tab === t.key ? 'on' : ''} aria-pressed={tab === t.key} onClick={() => { setTab(t.key); setPage(1); }}>
              {t.label} {!!count(t.key) && <span className="n">{count(t.key)}</span>}
            </button>
          ))}
        </div>
        <div className="adm-bar">
          <SearchBox placeholder="Search order number, name, phone or email" value={q} onChange={(v) => { setQ(v); setPage(1); }} />
          <div className="rng">
            <input className="adm-in" type="date" aria-label="From date" value={from} max={to || undefined} onChange={(e) => { setFrom(e.target.value); setPage(1); }} />
            to
            <input className="adm-in" type="date" aria-label="To date" value={to} min={from || undefined} onChange={(e) => { setTo(e.target.value); setPage(1); }} />
          </div>
          {(q || from || to) && <button type="button" className="adm-btn" onClick={() => { setQ(''); setFrom(''); setTo(''); setPage(1); }}>Clear</button>}
        </div>
        {error && <LoadError message={error} retry={reload} />}
        {!data ? loading && <Loading /> : data.rows.length ? (
          <div className={`adm-scroll ${loading ? 'adm-dim' : ''}`}>
            <table className="adm-tbl cards">
              <thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Status</th><th>Payment</th><th className="r">Total</th></tr></thead>
              <tbody>
                {data.rows.map((o) => (
                  <tr key={o.id} className="click" onClick={() => router.push(`/admin/orders/${o.id}`)}>
                    <td className="lead"><div><Link className="ttl" href={`/admin/orders/${o.id}`} onClick={(e) => e.stopPropagation()}>{orderNo(o.number)}</Link><div className="adm-sub">{fmtDate(o.createdAt)}</div></div></td>
                    <td data-l="Customer"><div>{o.customerName}<div className="adm-sub">{o.phone}</div></div></td>
                    <td data-l="Items">{o.itemCount}</td>
                    <td data-l="Status"><OrderBadge status={o.status} /></td>
                    <td data-l="Payment"><PayBadge status={o.paymentStatus} /></td>
                    <td data-l="Total" className="r adm-num"><b>{money(o.total)}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty icon={PackageOpen} title={filtered ? 'No orders match your search' : tab === 'to_ship' ? 'Nothing to send right now' : tab === 'all' ? 'No orders yet' : 'No orders here'}>
            {filtered ? 'Try a different word or clear the dates.' : tab === 'to_ship' ? 'Paid orders appear here, ready to pack.' : tab === 'all' ? 'New orders will show here as soon as they are placed.' : null}
          </Empty>
        )}
        {data && <Pager page={page} pages={data.pages} total={data.total} noun="order" onPage={setPage} />}
      </div>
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

const STEPS = ['Placed', 'Paid', 'Packing', 'Shipped', 'Delivered'];
const stepOf = (status: string) => ({ pending: 1, confirmed: 2, processing: 2, shipped: 4, delivered: 5 })[status] ?? 0;

const EVENT: Record<string, string> = {
  created: 'Order placed', payment_received: 'Payment received', payment_failed: 'Payment failed', refunded: 'Refunded', refund: 'Refunded', cancelled: 'Order cancelled', note: 'Note added',
};
const eventName = (e: Detail['events'][number]) =>
  e.type === 'status_changed' && e.toStatus ? orderStatusName(e.toStatus) : (EVENT[e.type] ?? e.type.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()));
const who = (actor: string) => (actor === 'system' ? 'Automatic' : actor === 'customer' ? 'Customer' : actor.replace(/^admin:/, ''));

const COURIERS = ['Delhivery', 'Blue Dart', 'DTDC', 'India Post', 'Shiprocket', 'Ekart', 'XpressBees', 'Ecom Express'];

function ShipModal({ hasEmail, onClose, onShip }: { hasEmail: boolean; onClose: () => void; onShip: (v: { carrier: string; trackingNumber: string; trackingUrl: string }) => Promise<void> }) {
  const [carrier, setCarrier] = useState('');
  const [trackingNumber, setTracking] = useState('');
  const [trackingUrl, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Modal title="Mark as shipped" onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          await onShip({ carrier: carrier.trim(), trackingNumber: trackingNumber.trim(), trackingUrl: trackingUrl.trim() });
          setBusy(false);
        }}
      >
        <div className="adm-grid">
          <p className="adm-mute">{hasEmail ? 'The customer gets an email with these tracking details.' : 'This customer gave no email, so please send them the tracking details by call or WhatsApp.'}</p>
          <div className="adm-row">
            <Field label="Courier"><input className="adm-in" list="adm-couriers" value={carrier} onChange={(e) => setCarrier(e.target.value)} maxLength={60} placeholder="For example Delhivery" /></Field>
            <Field label="Tracking number"><input className="adm-in" value={trackingNumber} onChange={(e) => setTracking(e.target.value)} maxLength={80} /></Field>
          </div>
          <datalist id="adm-couriers">{COURIERS.map((c) => <option key={c} value={c} />)}</datalist>
          <Field label="Tracking link" optional><input className="adm-in" type="url" value={trackingUrl} onChange={(e) => setUrl(e.target.value)} placeholder="https://" /></Field>
        </div>
        <div className="adm-actions">
          <button type="button" className="adm-btn" onClick={onClose}>Go back</button>
          <button className="adm-btn pri" disabled={busy}><Truck size={16} /> {busy ? 'Saving…' : 'Mark as shipped'}</button>
        </div>
      </form>
    </Modal>
  );
}

export function OrderDetail({ id }: { id: string }) {
  const router = useRouter();
  const { data, error, loading, reload } = useFetch<Detail>(`/api/admin/orders/${id}`);
  const [ship, setShip] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const back = { href: '/admin/orders', label: 'All orders' };
  if (!data) return <><PageHead title="Order" back={back} />{error ? <LoadError message={error} retry={reload} /> : loading && <div className="adm-card"><Loading /></div>}</>;

  const { order: o, items, events, customer } = data;
  const a = o.shippingAddress;
  const s = o.status;
  const paid = o.paymentStatus === 'paid';
  const run = async (body: object, ok: string) => {
    setBusy(true);
    if (await act(() => api(`/api/admin/orders/${id}/actions`, { method: 'POST', body }), ok)) {
      setShip(false);
      reload();
      router.refresh(); // the "to send" number in the menu
    }
    setBusy(false);
  };
  const address = [a.name, a.line1, a.line2, `${a.city}, ${a.state} ${a.pincode}`, `Phone: ${a.phone || o.phone}`].filter(Boolean).join('\n');
  const copy = () => navigator.clipboard.writeText(address).then(() => toast('Address copied'), () => toast('Could not copy. Please select the address and copy it.', 'err'));
  const mails = o.email ? 'The customer gets an email.' : 'This customer gave no email, so please call or WhatsApp them.';

  const cancel = async () => {
    if (await confirmDo({ title: 'Cancel this order?', body: `The bags go back into stock. ${paid ? `The customer has paid, so you will need to refund ${money(o.total)} next. ` : ''}${mails} This cannot be undone.`, yes: 'Cancel order', danger: true })) await run({ action: 'cancel' }, 'Order cancelled');
  };
  const refund = async () => {
    const viaRazorpay = o.paymentMethod === 'razorpay' && !!o.razorpayPaymentId;
    if (await confirmDo({ title: `Refund ${money(o.total)}?`, body: viaRazorpay ? 'Razorpay sends the full amount back to the customer. This cannot be undone.' : 'This only records the refund. Please send the money to the customer yourself.', yes: viaRazorpay ? 'Send refund' : 'Record refund', danger: true })) await run({ action: 'refund' }, 'Refund recorded');
  };
  const markPaid = async () => {
    if (await confirmDo({ title: 'Mark as paid?', body: `Only do this if you have received ${money(o.total)} yourself, for example by UPI or bank transfer.`, yes: 'Yes, I have the money' })) await run({ action: 'mark-paid' }, 'Marked as paid');
  };

  const refundButton = <button type="button" className="adm-btn pri dng" disabled={busy} onClick={refund}><RotateCcw size={16} /> Refund {money(o.total)}</button>;
  const next =
    s === 'pending' ? { tone: 'wait', title: 'Waiting for the customer to pay', text: 'Nothing to do. If they do not pay in time, the order closes by itself and the bags go back into stock.', btn: null }
    : s === 'confirmed' ? { tone: '', title: 'Next: pack this order', text: 'It is paid. Start packing, or mark it as shipped if it has already gone.', btn: <><button type="button" className="adm-btn" disabled={busy} onClick={() => run({ action: 'status', status: 'processing' }, 'Marked as packing')}><PackageOpen size={16} /> Start packing</button><button type="button" className="adm-btn pri" disabled={busy} onClick={() => setShip(true)}><Truck size={16} /> Mark as shipped</button></> }
    : s === 'processing' ? { tone: '', title: 'Next: hand it to the courier', text: 'When the parcel is on its way, mark it as shipped and add the tracking number.', btn: <button type="button" className="adm-btn pri" disabled={busy} onClick={() => setShip(true)}><Truck size={16} /> Mark as shipped</button> }
    : s === 'shipped' ? { tone: '', title: 'On its way to the customer', text: 'When the courier confirms delivery, mark it as delivered.', btn: <button type="button" className="adm-btn pri" disabled={busy} onClick={() => run({ action: 'status', status: 'delivered' }, 'Marked as delivered')}><PackageCheck size={16} /> Mark as delivered</button> }
    : s === 'delivered' ? { tone: 'ok', title: o.paymentStatus === 'refunded' ? 'Delivered, and refunded' : 'All done', text: 'This order has been delivered.', btn: null }
    : paid ? { tone: 'bad', title: 'Refund due', text: 'This order was cancelled after the customer paid. Please refund them.', btn: refundButton }
    : { tone: 'bad', title: 'This order was cancelled', text: o.paymentStatus === 'refunded' ? 'The customer has been refunded.' : 'No payment was taken.', btn: null };

  const canCancel = ['pending', 'confirmed', 'processing'].includes(s);
  const canRefund = paid && ['shipped', 'delivered'].includes(s);
  const canMarkPaid = o.paymentStatus !== 'paid' && o.paymentStatus !== 'refunded' && s === 'pending';
  const at = stepOf(s);
  return (
    <>
      <PageHead back={back} title={`Order ${orderNo(o.number)}`} sub={`Placed ${fmtDate(o.createdAt)}`}>
        <OrderBadge status={s} /> <PayBadge status={o.paymentStatus} />
      </PageHead>
      <div className="adm-grid">
        <section className="adm-card" aria-label="Progress">
          {s !== 'cancelled' && (
            <ol className="adm-steps">
              {STEPS.map((label, i) => (
                <li key={label} className={i < at ? 'done' : i === at ? 'now' : ''} aria-current={i === at ? 'step' : undefined}>
                  <span className="dot">{i < at ? <Check size={16} /> : i + 1}</span>
                  {label}
                </li>
              ))}
            </ol>
          )}
          <div className={`adm-next ${next.tone}`} style={s === 'cancelled' ? { marginTop: 0 } : undefined}>
            <div><b>{next.title}</b><p>{next.text}</p></div>
            {next.btn && <div className="acts">{next.btn}</div>}
          </div>
        </section>
        <div className="adm-two">
          <div className="adm-grid">
            <section className="adm-card flush">
              <div className="adm-chd" style={{ padding: '18px 16px 0' }}><h2>Items</h2></div>
              <table className="adm-tbl cards">
                <thead><tr><th>Bag</th><th className="r">Price</th><th className="r">Quantity</th><th className="r">Total</th></tr></thead>
                <tbody>
                  {items.map((i) => (
                    <tr key={i.id}>
                      <td className="lead"><div className="adm-cell"><Thumb url={i.imageUrl} /><div><b>{i.name}</b><div className="adm-sub">{i.colorName} · {i.sku}</div></div></div></td>
                      <td data-l="Price" className="r adm-num">{money(i.unitPrice)}</td><td data-l="Quantity" className="r">{i.quantity}</td><td data-l="Total" className="r adm-num">{money(i.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="adm-sum" style={{ borderTop: '1px solid var(--line)', maxWidth: 'none' }}>
                <div><span>Subtotal</span><span className="adm-num">{money(o.subtotal)}</span></div>
                {o.discount > 0 && <div><span>Discount{o.couponCode ? ` (${o.couponCode})` : ''}</span><span className="adm-num">−{money(o.discount)}</span></div>}
                <div><span>Shipping</span><span className="adm-num">{o.shippingFee ? money(o.shippingFee) : 'Free'}</span></div>
                <div className="t"><span>Total</span><span className="adm-num">{money(o.total)}</span></div>
              </div>
            </section>
            {o.customerNote && <section className="adm-card"><h2>Message from the customer</h2><p style={{ marginTop: 6, whiteSpace: 'pre-wrap' }}>{o.customerNote}</p></section>}
            <section className="adm-card">
              <div className="adm-chd"><h2>History</h2></div>
              <ul className="adm-tl">
                {events.map((e) => <li key={e.id}><b>{eventName(e)}</b><div className="adm-sub">{fmtDate(e.createdAt)} · {who(e.actor)}</div>{e.note && e.note !== eventName(e) && <div className="adm-sub">{e.note}</div>}</li>)}
              </ul>
            </section>
          </div>
          <div className="adm-grid">
            <section className="adm-card">
              <div className="adm-chd"><h2>Send to</h2><button type="button" className="adm-btn sm" onClick={copy}><Copy size={15} /> Copy address</button></div>
              <div className="adm-info"><b>{a.name}</b><span>{a.line1}</span>{a.line2 && <span>{a.line2}</span>}<span>{a.city}, {a.state} {a.pincode}</span><span>{a.phone || o.phone}</span></div>
              {(o.trackingNumber || o.carrier) && (
                <div className="adm-info" style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--line)' }}>
                  <span className="adm-sub">Shipped with</span><b>{[o.carrier, o.trackingNumber].filter(Boolean).join(' · ')}</b>
                  {o.trackingUrl && <a className="adm-link" href={o.trackingUrl} target="_blank" rel="noreferrer noopener">Track parcel</a>}
                </div>
              )}
            </section>
            <section className="adm-card">
              <div className="adm-chd"><h2>Customer</h2>{customer && <Link className="adm-link" href={`/admin/customers/${customer.id}`}>View customer</Link>}</div>
              <div className="adm-info"><b>{customer?.name ?? a.name}{customer?.isBlocked && ' (blocked)'}</b>{o.email && <a className="adm-link" href={`mailto:${o.email}`} style={{ overflowWrap: 'anywhere' }}>{o.email}</a>}<span>{o.phone}</span></div>
              <div className="adm-btns">
                <a className="adm-btn sm" href={`tel:+91${o.phone}`}><Phone size={15} /> Call</a>
                <a className="adm-btn sm" href={`https://wa.me/91${o.phone}`} target="_blank" rel="noreferrer noopener"><MessageCircle size={15} /> WhatsApp</a>
              </div>
              {!o.email && <div className="adm-note" style={{ marginTop: 12 }}>No email given, so this customer gets no automatic updates. Please call or WhatsApp them when you ship or cancel.</div>}
            </section>
            <section className="adm-card">
              <Field label="Private note" hint="Only you can see this."><textarea className="adm-ta" value={note ?? o.adminNote} onChange={(e) => setNote(e.target.value)} maxLength={2000} /></Field>
              <button type="button" className="adm-btn sm" style={{ marginTop: 10 }} disabled={busy || note === null || note === o.adminNote} onClick={() => run({ action: 'note', adminNote: note ?? '' }, 'Note saved')}>Save note</button>
            </section>
            {(canCancel || canRefund || canMarkPaid || o.razorpayPaymentId) && (
              <section className="adm-card">
                <h2>Other actions</h2>
                {o.razorpayPaymentId && <p className="adm-sub" style={{ overflowWrap: 'anywhere' }}>Razorpay payment {o.razorpayPaymentId}</p>}
                <div className="adm-btns">
                  {canMarkPaid && <button type="button" className="adm-btn sm" disabled={busy} onClick={markPaid}><Wallet size={15} /> Mark as paid</button>}
                  {canRefund && <button type="button" className="adm-btn sm dng" disabled={busy} onClick={refund}><RotateCcw size={15} /> Refund</button>}
                  {canCancel && <button type="button" className="adm-btn sm dng" disabled={busy} onClick={cancel}><Ban size={15} /> Cancel order</button>}
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
      {ship && <ShipModal hasEmail={!!o.email} onClose={() => setShip(false)} onShip={(v) => run({ action: 'status', status: 'shipped', ...v }, 'Marked as shipped')} />}
    </>
  );
}
