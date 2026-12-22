'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { SiteHeader } from '@/components/SiteHeader';
import { formatPrice } from '@/lib/format';
import { type LastOrder, readLastOrder, saveLastOrder } from '@/lib/last-order';
import { storeApi, StoreApiError } from '@/lib/storefront';

type Status = 'confirming' | 'confirmed' | 'delayed';

/** Tells the server about the payment, trying again if the connection drops. The Razorpay webhook is the backup. */
async function confirmPayment(o: LastOrder): Promise<boolean> {
  const { payment } = o;
  if (!payment) return o.confirmed;
  for (const waitMs of [0, 1500, 4000]) {
    if (waitMs) await new Promise((r) => setTimeout(r, waitMs));
    try {
      const r = await storeApi<{ status: string }>('/api/checkout/verify', {
        method: 'POST',
        keepalive: true,
        body: JSON.stringify({
          razorpayOrderId: payment.razorpay_order_id,
          razorpayPaymentId: payment.razorpay_payment_id,
          razorpaySignature: payment.razorpay_signature,
        }),
      });
      // Paid after the order had already been closed: the shop refunds it, so never call it confirmed.
      return r.status !== 'cancelled';
    } catch (e) {
      if (e instanceof StoreApiError && e.status >= 400 && e.status < 500 && e.status !== 429) return false;
    }
  }
  return false;
}

/** Shown the moment Razorpay reports success; the server confirms the payment while the shopper reads it. */
export function OrderConfirmed() {
  const [order, setOrder] = useState<LastOrder | null>(null);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<Status>('confirming');

  useEffect(() => {
    let alive = true;
    const o = readLastOrder();
    setOrder(o);
    setReady(true);
    if (!o) return;
    if (o.confirmed) {
      setStatus('confirmed');
      return;
    }
    void confirmPayment(o).then((ok) => {
      if (ok) saveLastOrder({ ...o, confirmed: true });
      if (alive) setStatus(ok ? 'confirmed' : 'delayed');
    });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <>
      <SiteHeader />
      <main className="order-done">
        {!ready ? null : !order ? (
          <div className="order-done-head">
            <h1 className="font-serif">No recent order here</h1>
            <p>
              If you have just paid, <Link href="/contact">contact us</Link> with your order number and we will help you.
            </p>
            <Link href="/" className="btn-primary">
              Continue Shopping
            </Link>
          </div>
        ) : (
          <>
            <div className="order-done-head">
              <span className="order-done-tick">
                <Check size={26} />
              </span>
              <h1 className="font-serif">Thank you for your order</h1>
              <p className="order-done-number">Order {order.orderNumber}</p>
              <p role="status" className={`order-done-status is-${status}`}>
                {status === 'confirming' && (
                  <>
                    <Loader2 size={14} className="spin" /> Payment received. Confirming your order…
                  </>
                )}
                {status === 'confirmed' && 'Payment received. Your order is confirmed.'}
                {status === 'delayed' &&
                  'Your payment went through, but confirming the order is taking longer than usual. Please do not pay again. If you do not hear from us soon, contact us with your order number.'}
              </p>
              {order.email ? (
                <p>We will send order updates to {order.email}.</p>
              ) : (
                <p className="checkout-note">
                  You did not add an email, so you will not get order updates.{' '}
                  <strong>Take a screenshot or note down {order.orderNumber}.</strong> To check on your order,{' '}
                  <Link href="/contact">contact us</Link> with this number.
                </p>
              )}
            </div>

            <div className="checkout-card">
              <ul className="checkout-items">
                {order.items.map((i, n) => (
                  <li key={n}>
                    <span className="checkout-thumb">{i.image && <Image src={i.image} alt="" fill sizes="64px" />}</span>
                    <span className="checkout-item-name">
                      {i.name}
                      <small>
                        {i.colorName} × {i.quantity}
                      </small>
                    </span>
                    <strong>{formatPrice(i.lineTotal)}</strong>
                  </li>
                ))}
              </ul>
              <div className="checkout-summary">
                <div>
                  <span>Subtotal</span>
                  <span>{formatPrice(order.subtotal)}</span>
                </div>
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
                  <span>Total paid</span>
                  <span>{formatPrice(order.total)}</span>
                </div>
              </div>
              <div className="order-done-address">
                <strong>Delivering to</strong>
                {order.shipTo.map((l, n) => (
                  <span key={n}>{l}</span>
                ))}
              </div>
            </div>

            <Link href="/" className="btn-primary order-done-cta">
              Continue Shopping
            </Link>
          </>
        )}
      </main>
    </>
  );
}
