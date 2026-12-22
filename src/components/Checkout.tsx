'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, CreditCard, Loader2, Truck } from 'lucide-react';
import { formatPrice } from '@/lib/format';
import { publicConfig } from '@/lib/public-config';
import { newIdempotencyKey, storeApi, StoreApiError } from '@/lib/storefront';
import type { CartItem } from '@/lib/types/catalog';

/* ───────────────────────── types ───────────────────────── */

interface CheckoutOptions {
  cod: boolean;
  codMaxTotal: number;
  online: boolean;
}

interface CouponPreview {
  code: string;
  description: string | null;
  subtotal: number;
  discount: number;
  shippingFee: number;
  total: number;
}

interface CheckoutResult {
  order: {
    id: string;
    orderNumber: string;
    paymentMethod: string;
    paymentStatus: string;
    subtotal: number;
    shippingFee: number;
    discount: number;
    total: number;
    currency: string;
  };
  razorpay?: { keyId: string; orderId: string; amount: number; currency: string };
}

export interface PlacedOrder {
  orderNumber: string;
  /** Empty when the guest did not give one. */
  email: string;
  phone: string;
  paymentMethod: 'cod' | 'razorpay';
  total: number;
}

interface RazorpaySuccess {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
  on: (event: 'payment.failed', cb: (r: { error?: { description?: string } }) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

/* ───────────────────────── razorpay loader ───────────────────────── */

let razorpayScript: Promise<void> | null = null;

function loadRazorpay(): Promise<void> {
  if (typeof window !== 'undefined' && window.Razorpay) return Promise.resolve();
  razorpayScript ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      razorpayScript = null;
      s.remove();
      reject(new Error('Could not load the payment window. Check your connection and try again.'));
    };
    document.body.appendChild(s);
  });
  return razorpayScript;
}

/* ───────────────────────── component ───────────────────────── */

/** 10-digit Indian mobile, with optional +91 / 91 / 0 and spaces or dashes (same rule as the server). */
const MOBILE_PATTERN = '(\\+?91|0)?[\\s\\-]*[6-9]([\\s\\-]*[0-9]){9}';

function Field({ label, required, hint, hintId, children }: { label: string; required?: boolean; hint?: string; hintId?: string; children: React.ReactNode }) {
  return (
    <div className="checkout-field">
      <label>
        <span className="checkout-label">
          {label} {required ? <i aria-hidden="true">*</i> : <small>(optional)</small>}
        </span>
        {children}
      </label>
      {hint && (
        <p className="checkout-hint" id={hintId}>
          {hint}
        </p>
      )}
    </div>
  );
}

const EMPTY_FORM = {
  name: '',
  email: '',
  phone: '',
  line1: '',
  line2: '',
  city: '',
  state: '',
  pincode: '',
  note: '',
};

const DETAILS_KEY = 'pd-checkout-details-v1';

/** Only send a finished email with the coupon check, so a half-typed one does not block the coupon. */
const validEmail = (v: string) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? v.trim() : undefined);

interface CheckoutProps {
  cart: CartItem[];
  onBack: () => void;
  onComplete: (order: PlacedOrder) => void;
}

export function Checkout({ cart, onBack, onComplete }: CheckoutProps) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [options, setOptions] = useState<CheckoutOptions | null>(null);
  const [optionsError, setOptionsError] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'razorpay'>('razorpay');
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState<CouponPreview | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponBusy, setCouponBusy] = useState(false);
  const [busy, setBusy] = useState<false | 'placing' | 'paying' | 'verifying'>(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<CheckoutResult | null>(null);
  const idemKey = useRef(newIdempotencyKey());

  const items = useMemo(
    () => cart.map((c) => ({ variantId: c.variant.id, quantity: c.quantity })),
    [cart]
  );
  const cartSignature = items.map((i) => `${i.variantId}:${i.quantity}`).join('|');

  // Remember contact + address on this device only (convenience; never sent anywhere but checkout).
  useEffect(() => {
    try {
      const saved = localStorage.getItem(DETAILS_KEY);
      if (saved) setForm({ ...EMPTY_FORM, ...JSON.parse(saved), note: '' });
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    let alive = true;
    storeApi<CheckoutOptions>('/api/checkout')
      .then((o) => {
        if (!alive) return;
        setOptions(o);
        setPaymentMethod(o.online ? 'razorpay' : 'cod');
      })
      .catch((e: Error) => alive && setOptionsError(e.message));
    return () => {
      alive = false;
    };
  }, []);

  // A coupon preview is only valid for the bag it was computed for.
  useEffect(() => {
    setCoupon(null);
  }, [cartSignature]);

  const estimate = useMemo(() => {
    if (coupon) return coupon;
    const subtotal = cart.reduce((s, c) => s + c.product.priceCents * c.quantity, 0);
    const shippingFee = subtotal >= publicConfig.freeShippingThreshold ? 0 : publicConfig.shippingFee;
    return { subtotal, discount: 0, shippingFee, total: subtotal + shippingFee };
  }, [cart, coupon]);

  const codAllowed = !!options?.cod && estimate.total <= (options?.codMaxTotal ?? Infinity);
  const onlineAllowed = !!options?.online;

  useEffect(() => {
    if (!options) return;
    if (paymentMethod === 'cod' && !codAllowed && onlineAllowed) setPaymentMethod('razorpay');
    if (paymentMethod === 'razorpay' && !onlineAllowed && codAllowed) setPaymentMethod('cod');
  }, [options, codAllowed, onlineAllowed, paymentMethod]);

  const set = (k: keyof typeof EMPTY_FORM) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const applyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    setCouponBusy(true);
    setCouponError(null);
    try {
      const r = await storeApi<{ coupon: CouponPreview }>('/api/coupons/validate', {
        method: 'POST',
        body: JSON.stringify({ code, items, email: validEmail(form.email), phone: form.phone.trim() || undefined }),
      });
      setCoupon(r.coupon);
      setCouponInput(r.coupon.code);
    } catch (e) {
      setCoupon(null);
      setCouponError((e as Error).message);
    } finally {
      setCouponBusy(false);
    }
  };

  const finish = (result: CheckoutResult) => {
    try {
      const { note: _note, ...keep } = form;
      void _note;
      localStorage.setItem(DETAILS_KEY, JSON.stringify(keep));
    } catch {
      /* ignore */
    }
    onComplete({
      orderNumber: result.order.orderNumber,
      email: form.email.trim(),
      phone: form.phone.trim(),
      paymentMethod: result.order.paymentMethod as PlacedOrder['paymentMethod'],
      total: result.order.total,
    });
  };

  const openPayment = async (result: CheckoutResult) => {
    const rp = result.razorpay;
    if (!rp) return finish(result);
    setBusy('paying');
    setError(null);
    try {
      await loadRazorpay();
    } catch (e) {
      setBusy(false);
      setError((e as Error).message);
      return;
    }
    const Razorpay = window.Razorpay;
    if (!Razorpay) {
      setBusy(false);
      setError('Could not load the payment window. Please try again.');
      return;
    }
    const rzp = new Razorpay({
      key: rp.keyId,
      order_id: rp.orderId,
      amount: rp.amount,
      currency: rp.currency,
      name: 'Pastels Dazzle',
      description: `Order ${result.order.orderNumber}`,
      prefill: { name: form.name.trim(), email: form.email.trim() || undefined, contact: form.phone.trim() },
      theme: { color: '#8C4A3B' },
      handler: async (r: RazorpaySuccess) => {
        setBusy('verifying');
        try {
          await storeApi('/api/checkout/verify', {
            method: 'POST',
            body: JSON.stringify({
              razorpayOrderId: r.razorpay_order_id,
              razorpayPaymentId: r.razorpay_payment_id,
              razorpaySignature: r.razorpay_signature,
            }),
          });
          finish(result);
        } catch (e) {
          setBusy(false);
          setError(
            `We received your payment but could not confirm it yet (${(e as Error).message}). ` +
              `Order ${result.order.orderNumber} will update automatically shortly. Please do not pay again.`
          );
        }
      },
      modal: {
        ondismiss: () => {
          setBusy(false);
          setError(
            `Payment was not completed. Order ${result.order.orderNumber} is held for a short while, so you can retry the payment below.`
          );
        },
      },
    });
    rzp.on('payment.failed', (r) => {
      setError(r.error?.description || 'The payment failed. You can try again or use another method.');
    });
    rzp.open();
  };

  const placeOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setBusy('placing');
    const customer = { name: form.name.trim(), email: form.email.trim() || undefined, phone: form.phone.trim() };
    try {
      const result = await storeApi<CheckoutResult>('/api/checkout', {
        method: 'POST',
        headers: { 'idempotency-key': idemKey.current },
        body: JSON.stringify({
          items,
          customer,
          shippingAddress: {
            name: customer.name,
            phone: customer.phone,
            line1: form.line1.trim(),
            line2: form.line2.trim(),
            city: form.city.trim(),
            state: form.state.trim(),
            pincode: form.pincode.trim(),
            country: 'IN',
          },
          paymentMethod,
          note: form.note.trim(),
          couponCode: coupon?.code,
        }),
      });
      // The order now exists: any further "Place order" is a new attempt.
      idemKey.current = newIdempotencyKey();
      if (result.order.paymentMethod === 'razorpay' && result.razorpay) {
        setPending(result);
        await openPayment(result);
      } else {
        finish(result);
      }
    } catch (err) {
      setBusy(false);
      const msg = err instanceof StoreApiError ? err.message : 'Something went wrong. Please try again.';
      setError(msg);
    }
  };

  if (pending) {
    return (
      <div className="checkout-pane">
        <div className="checkout-pending">
          <CreditCard size={26} />
          <h4 className="font-serif">Complete your payment</h4>
          <p>
            Order <strong>{pending.order.orderNumber}</strong> · {formatPrice(pending.order.total)}
          </p>
          {error && <p className="form-error">{error}</p>}
          <button
            type="button"
            className="btn-primary"
            style={{ width: '100%' }}
            disabled={!!busy}
            onClick={() => openPayment(pending)}
          >
            {busy === 'verifying' ? 'Confirming payment…' : busy ? 'Opening payment…' : `Pay ${formatPrice(pending.order.total)}`}
          </button>
          <button
            type="button"
            className="btn-secondary"
            style={{ width: '100%', marginTop: 10 }}
            disabled={!!busy}
            onClick={() => {
              setPending(null);
              setError(null);
            }}
          >
            Back to checkout
          </button>
        </div>
      </div>
    );
  }

  const noMethods = options && !codAllowed && !onlineAllowed;

  return (
    <form className="checkout-pane" onSubmit={placeOrder}>
      <button type="button" className="checkout-back" onClick={onBack}>
        <ArrowLeft size={14} /> Back to bag
      </button>

      <p className="checkout-guest">
        <strong>Guest checkout.</strong> No account or password needed.
      </p>

      <fieldset className="checkout-section" disabled={!!busy}>
        <legend>Contact</legend>
        <Field label="Full name" required>
          <input className="checkout-input" autoComplete="name" required minLength={2} maxLength={100} value={form.name} onChange={set('name')} />
        </Field>
        <Field label="Mobile number" required>
          <input
            className="checkout-input"
            type="tel"
            placeholder="10-digit mobile number"
            autoComplete="tel"
            required
            maxLength={16}
            pattern={MOBILE_PATTERN}
            title="Enter a valid 10-digit Indian mobile number"
            value={form.phone}
            onChange={set('phone')}
          />
        </Field>
        <Field
          label="Email"
          hintId="checkout-email-hint"
          hint="We recommend adding your email. We send order updates by email only."
        >
          <input
            className="checkout-input"
            type="email"
            placeholder="you@example.com"
            autoComplete="email"
            aria-describedby="checkout-email-hint"
            maxLength={254}
            value={form.email}
            onChange={set('email')}
          />
        </Field>
      </fieldset>

      <fieldset className="checkout-section" disabled={!!busy}>
        <legend>Shipping address (India)</legend>
        <Field label="House / flat, street" required>
          <input className="checkout-input" autoComplete="address-line1" required minLength={3} maxLength={200} value={form.line1} onChange={set('line1')} />
        </Field>
        <Field label="Area, landmark">
          <input className="checkout-input" autoComplete="address-line2" maxLength={200} value={form.line2} onChange={set('line2')} />
        </Field>
        <div className="checkout-row">
          <Field label="City" required>
            <input className="checkout-input" autoComplete="address-level2" required minLength={2} maxLength={80} value={form.city} onChange={set('city')} />
          </Field>
          <Field label="State" required>
            <input className="checkout-input" autoComplete="address-level1" required minLength={2} maxLength={80} value={form.state} onChange={set('state')} />
          </Field>
        </div>
        <Field label="Pincode" required>
          <input
            className="checkout-input"
            inputMode="numeric"
            autoComplete="postal-code"
            required
            pattern="^[1-9][0-9]{5}$"
            maxLength={6}
            title="Enter a valid 6-digit pincode"
            value={form.pincode}
            onChange={set('pincode')}
          />
        </Field>
        <Field label="Order note">
          <textarea className="checkout-input" rows={2} maxLength={500} value={form.note} onChange={set('note')} />
        </Field>
      </fieldset>

      <fieldset className="checkout-section" disabled={!!busy}>
        <legend>Payment</legend>
        {!options && !optionsError && <p className="checkout-muted">Loading payment options…</p>}
        {optionsError && <p className="form-error">{optionsError}</p>}
        {noMethods && (
          <p className="form-error">
            {options?.cod
              ? `Cash on Delivery is available up to ${formatPrice(options.codMaxTotal)}, and online payment is not set up yet.`
              : 'Checkout is temporarily unavailable. Please try again later.'}
          </p>
        )}
        {options && (
          <div className="pay-options">
            <label className={`pay-option ${paymentMethod === 'razorpay' ? 'active' : ''} ${onlineAllowed ? '' : 'disabled'}`}>
              <input type="radio" name="pay" value="razorpay" disabled={!onlineAllowed} checked={paymentMethod === 'razorpay'} onChange={() => setPaymentMethod('razorpay')} />
              <CreditCard size={16} />
              <span>
                Pay online
                <small>{onlineAllowed ? 'UPI, cards, net banking (Razorpay)' : 'Not available yet'}</small>
              </span>
            </label>
            <label className={`pay-option ${paymentMethod === 'cod' ? 'active' : ''} ${codAllowed ? '' : 'disabled'}`}>
              <input type="radio" name="pay" value="cod" disabled={!codAllowed} checked={paymentMethod === 'cod'} onChange={() => setPaymentMethod('cod')} />
              <Truck size={16} />
              <span>
                Cash on Delivery
                <small>
                  {!options.cod
                    ? 'Not available'
                    : codAllowed
                      ? 'Pay when your bag arrives'
                      : `Only for orders up to ${formatPrice(options.codMaxTotal)}`}
                </small>
              </span>
            </label>
          </div>
        )}
      </fieldset>

      <div className="checkout-section">
        <div className="checkout-row" style={{ alignItems: 'stretch' }}>
          <input
            className="checkout-input"
            placeholder="Coupon code"
            value={couponInput}
            onChange={(e) => {
              setCouponInput(e.target.value);
              setCouponError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void applyCoupon();
              }
            }}
            disabled={!!busy}
          />
          {coupon ? (
            <button
              type="button"
              className="btn-secondary checkout-coupon-btn"
              onClick={() => {
                setCoupon(null);
                setCouponInput('');
              }}
              disabled={!!busy}
            >
              Remove
            </button>
          ) : (
            <button type="button" className="btn-secondary checkout-coupon-btn" onClick={applyCoupon} disabled={couponBusy || !!busy || !couponInput.trim()}>
              {couponBusy ? 'Checking…' : 'Apply'}
            </button>
          )}
        </div>
        {couponError && <p className="form-error">{couponError}</p>}
        {coupon && (
          <p className="checkout-success">
            {coupon.code} applied{coupon.description ? ` · ${coupon.description}` : ''}
          </p>
        )}
      </div>

      <div className="checkout-summary">
        <div>
          <span>Subtotal</span>
          <span>{formatPrice(estimate.subtotal)}</span>
        </div>
        {estimate.discount > 0 && (
          <div>
            <span>Discount</span>
            <span>−{formatPrice(estimate.discount)}</span>
          </div>
        )}
        <div>
          <span>Shipping</span>
          <span>{estimate.shippingFee === 0 ? 'Free' : formatPrice(estimate.shippingFee)}</span>
        </div>
        <div className="checkout-total">
          <span>Total</span>
          <span>{formatPrice(estimate.total)}</span>
        </div>
      </div>

      {error && <p className="form-error">{error}</p>}

      <button type="submit" className="btn-primary" style={{ width: '100%' }} disabled={!!busy || !options || !!noMethods}>
        {busy ? (
          <>
            <Loader2 size={15} className="spin" /> {busy === 'placing' ? 'Placing order…' : 'Processing…'}
          </>
        ) : paymentMethod === 'cod' ? (
          'Place order'
        ) : (
          `Pay ${formatPrice(estimate.total)}`
        )}
      </button>
      <p className="mt-3 text-center text-[0.72rem] leading-5 text-muted">
        By placing this order you agree to our{' '}
        <a href="/terms-and-conditions" target="_blank" className="text-terracotta underline">
          Terms
        </a>
        ,{' '}
        <a href="/refund-policy" target="_blank" className="text-terracotta underline">
          Refund
        </a>{' '}
        and{' '}
        <a href="/privacy-policy" target="_blank" className="text-terracotta underline">
          Privacy
        </a>{' '}
        policies.
      </p>
    </form>
  );
}
