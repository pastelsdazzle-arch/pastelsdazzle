'use client';

import { useState } from 'react';
import { Package, X } from 'lucide-react';
import { formatPrice } from '@/lib/format';
import { storeApi } from '@/lib/storefront';

interface TrackedOrder {
  number: number;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  subtotal: number;
  shippingFee: number;
  discount: number;
  total: number;
  carrier: string | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
  placedAt: string;
  items: { name: string; colorName: string; quantity: number; unitPrice: number }[];
  timeline: { type: string; status: string | null; at: string }[];
}

const STATUS_LABEL: Record<string, string> = {
  pending: 'Awaiting payment',
  confirmed: 'Confirmed',
  processing: 'Being prepared',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

const PAYMENT_LABEL: Record<string, string> = {
  pending: 'Payment pending',
  paid: 'Paid',
  failed: 'Payment failed',
  refunded: 'Refunded',
};

const dateFmt = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

/** Safe external link: only http(s) tracking URLs are rendered as links. */
const safeUrl = (u: string | null) => (u && /^https?:\/\//i.test(u) ? u : null);

export function TrackOrderModal({
  initial,
  onClose,
}: {
  initial?: { number?: string; contact?: string };
  onClose: () => void;
}) {
  const [number, setNumber] = useState(initial?.number ?? '');
  const [contact, setContact] = useState(initial?.contact ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<TrackedOrder | null>(null);

  const lookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ number: number.trim(), contact: contact.trim() });
      const r = await storeApi<{ order: TrackedOrder }>(`/api/orders/track?${qs}`);
      setOrder(r.order);
    } catch (err) {
      setOrder(null);
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const tracking = order && safeUrl(order.trackingUrl);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Track your order" onClick={onClose}>
      <div
        className="modal-card"
        style={{ maxWidth: 460, gridTemplateColumns: '1fr', padding: '28px 26px', maxHeight: '90vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" aria-label="Close" onClick={onClose} className="modal-close-btn">
          <X size={17} />
        </button>

        <div className="section-kicker" style={{ marginBottom: 4 }}>
          Client Care
        </div>
        <h3 className="font-serif" style={{ fontSize: '1.8rem', marginBottom: 6 }}>
          Track your order
        </h3>
        <p className="checkout-muted" style={{ marginBottom: 18 }}>
          Enter the order number from your confirmation (e.g. PD-1001) and the email or mobile number you ordered with.
        </p>

        <form onSubmit={lookup} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <input className="checkout-input" placeholder="Order number" required maxLength={20} value={number} onChange={(e) => setNumber(e.target.value)} />
          <input className="checkout-input" placeholder="Email or mobile number" required maxLength={254} value={contact} onChange={(e) => setContact(e.target.value)} />
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? 'Looking up…' : 'Track order'}
          </button>
          {error && <p className="form-error">{error}</p>}
        </form>

        {order && (
          <div className="track-result">
            <div className="track-head">
              <Package size={18} />
              <div>
                <strong>PD-{order.number}</strong>
                <div className="checkout-muted">Placed {dateFmt(order.placedAt)}</div>
              </div>
              <span className={`track-status status-${order.status}`}>{STATUS_LABEL[order.status] ?? order.status}</span>
            </div>

            <ul className="track-items">
              {order.items.map((i, idx) => (
                <li key={idx}>
                  <span>
                    {i.name} <small>({i.colorName}) × {i.quantity}</small>
                  </span>
                  <span>{formatPrice(i.unitPrice * i.quantity)}</span>
                </li>
              ))}
            </ul>

            <div className="checkout-summary" style={{ marginTop: 10 }}>
              {order.discount > 0 && (
                <div>
                  <span>Discount</span>
                  <span>−{formatPrice(order.discount)}</span>
                </div>
              )}
              <div>
                <span>Shipping</span>
                <span>{order.shippingFee === 0 ? 'Free' : formatPrice(order.shippingFee)}</span>
              </div>
              <div className="checkout-total">
                <span>Total</span>
                <span>{formatPrice(order.total)}</span>
              </div>
              <div>
                <span>{order.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Online payment'}</span>
                <span>{PAYMENT_LABEL[order.paymentStatus] ?? order.paymentStatus}</span>
              </div>
            </div>

            {(order.carrier || order.trackingNumber) && (
              <p className="checkout-muted" style={{ marginTop: 10 }}>
                {order.carrier && <>Carrier: <strong>{order.carrier}</strong> </>}
                {order.trackingNumber && <>· Tracking: <strong>{order.trackingNumber}</strong></>}
                {tracking && (
                  <>
                    {' '}
                    ·{' '}
                    <a href={tracking} target="_blank" rel="noopener noreferrer">
                      Track shipment
                    </a>
                  </>
                )}
              </p>
            )}

            {order.timeline.length > 0 && (
              <ol className="track-timeline">
                {order.timeline.map((t, idx) => (
                  <li key={idx}>
                    <span>{t.type === 'payment_received' ? 'Payment received' : STATUS_LABEL[t.status ?? ''] ?? t.status}</span>
                    <small>{dateFmt(t.at)}</small>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
