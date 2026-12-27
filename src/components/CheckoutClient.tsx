'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Lock } from 'lucide-react';
import { useCart } from '@/components/CartProvider';
import { SiteHeader } from '@/components/SiteHeader';
import { formatPrice } from '@/lib/format';
import { saveLastOrder } from '@/lib/last-order';
import { publicConfig } from '@/lib/public-config';
import { loadRazorpay, payWithRazorpay, type RazorpaySuccess } from '@/lib/razorpay-client';
import { isPincode, shippingCharge } from '@/lib/shipping';
import { newIdempotencyKey, primaryImage, storeApi, StoreApiError } from '@/lib/storefront';
import type { Product } from '@/lib/types/catalog';

interface CouponPreview {
  code: string;
  description: string | null;
  subtotal: number;
  discount: number;
  freeShipping: boolean;
}

interface CheckoutResult {
  order: { id: string; orderNumber: string; subtotal: number; shippingFee: number; discount: number; total: number };
  razorpay?: { keyId: string; orderId: string; amount: number; currency: string };
}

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

/** An unpaid order can be paid for this long before starting again (the server holds the stock for 30 minutes). */
const RESUME_MS = 20 * 60_000;

/** Only send a finished email with the coupon check, so a half-typed one does not block the coupon. */
const validEmail = (v: string) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? v.trim() : undefined);

export function CheckoutClient({ paymentsReady, products }: { paymentsReady: boolean; products: Product[] | null }) {
  const router = useRouter();
  const { cart, ready, clearCart, syncCatalog } = useCart();
  const [form, setForm] = useState(EMPTY_FORM);
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState<CouponPreview | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponBusy, setCouponBusy] = useState(false);
  const [busy, setBusy] = useState<false | 'placing' | 'paying' | 'done'>(false);
  const [error, setError] = useState<string | null>(null);
  const idemKey = useRef(newIdempotencyKey());
  /** Order created here but not paid yet: pressing Pay again resumes it instead of making a second one. */
  const unpaid = useRef<{ signature: string; result: CheckoutResult; at: number } | null>(null);

  const items = useMemo(() => cart.map((c) => ({ variantId: c.variant.id, quantity: c.quantity })), [cart]);
  const cartSignature = items.map((i) => `${i.variantId}:${i.quantity}`).join('|');

  // Bring the saved bag up to date first, so the total shown here is the total charged.
  useEffect(() => {
    if (ready && products) syncCatalog(products, true);
  }, [ready, products, syncCatalog]);

  // Get the slow parts ready while the shopper types: Razorpay's script, the database and the next page.
  useEffect(() => {
    void loadRazorpay();
    void storeApi('/api/checkout').catch(() => {});
    router.prefetch('/order-confirmed');
  }, [router]);

  // Remember contact + address on this device only (convenience; never sent anywhere but checkout).
  useEffect(() => {
    try {
      const saved = localStorage.getItem(DETAILS_KEY);
      if (saved) setForm({ ...EMPTY_FORM, ...JSON.parse(saved), note: '' });
    } catch {
      /* ignore */
    }
  }, []);

  // A coupon preview is only valid for the bag it was computed for.
  useEffect(() => {
    setCoupon(null);
  }, [cartSignature]);

  const estimate = useMemo(() => {
    const subtotal = coupon?.subtotal ?? cart.reduce((s, c) => s + c.product.priceCents * c.quantity, 0);
    const discount = coupon?.discount ?? 0;
    const free = coupon?.freeShipping || subtotal >= publicConfig.freeShippingThreshold;
    // Null until the pincode is complete: the charge depends on it.
    const shippingFee = free
      ? 0
      : isPincode(form.pincode)
        ? shippingCharge(form.pincode, cart.map((c) => ({ weightGrams: c.product.weightGrams, quantity: c.quantity })))
        : null;
    return { subtotal, discount, shippingFee, total: subtotal - discount + (shippingFee ?? 0) };
  }, [cart, coupon, form.pincode]);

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

  const onPaid = (result: CheckoutResult, payment?: RazorpaySuccess) => {
    setBusy('done');
    const { note: _note, ...keep } = form;
    void _note;
    try {
      localStorage.setItem(DETAILS_KEY, JSON.stringify(keep));
    } catch {
      /* ignore */
    }
    const { order } = result;
    saveLastOrder({
      orderNumber: order.orderNumber,
      email: form.email.trim(),
      phone: form.phone.trim(),
      shipTo: [form.name, form.line1, form.line2, `${form.city.trim()}, ${form.state.trim()} ${form.pincode.trim()}`]
        .map((l) => l.trim())
        .filter(Boolean),
      items: cart.map((c) => ({
        name: c.product.name,
        colorName: c.variant.colorName,
        quantity: c.quantity,
        lineTotal: c.product.priceCents * c.quantity,
        image: primaryImage(c.product).url,
      })),
      subtotal: order.subtotal,
      discount: order.discount,
      shippingFee: order.shippingFee,
      total: order.total,
      payment,
      confirmed: !payment,
    });
    // Straight to the confirmation page; it confirms the payment with the server while it is on screen.
    router.replace('/order-confirmed');
    clearCart();
  };

  const openPayment = async (result: CheckoutResult) => {
    const rp = result.razorpay;
    if (!rp) {
      setBusy(false);
      setError('We could not start the payment. Please try again.');
      return;
    }
    setBusy('paying');
    await payWithRazorpay(
      {
        keyId: rp.keyId,
        razorpayOrderId: rp.orderId,
        amount: rp.amount,
        currency: rp.currency,
        orderNumber: result.order.orderNumber,
        prefill: { name: form.name.trim(), email: validEmail(form.email), contact: `+91${form.phone.replace(/\D/g, '').slice(-10)}` },
      },
      {
        onSuccess: (payment) => onPaid(result, payment),
        isPaid: () =>
          storeApi<{ paid: boolean }>('/api/checkout/status', {
            method: 'POST',
            body: JSON.stringify({ razorpayOrderId: rp.orderId }),
          }).then(
            (r) => r.paid,
            () => false
          ),
        onDismiss: () => {
          setBusy((b) => (b === 'done' ? b : false));
          setError('Your payment was not completed. Your bag is saved, so you can press Pay to try again.');
        },
        onLoadError: () => {
          setBusy(false);
          setError('Could not load the payment window. Check your connection and try again.');
        },
      }
    );
  };

  const placeOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setBusy('placing');
    const customer = { name: form.name.trim(), email: form.email.trim() || undefined, phone: form.phone.trim() };
    const details = {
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
      note: form.note.trim(),
      couponCode: coupon?.code,
    };
    const signature = JSON.stringify(details);
    const earlier = unpaid.current;
    if (earlier?.signature === signature && Date.now() - earlier.at < RESUME_MS) return openPayment(earlier.result);
    try {
      const result = await storeApi<CheckoutResult>('/api/checkout', {
        method: 'POST',
        headers: { 'idempotency-key': idemKey.current },
        body: JSON.stringify({ ...details, replaces: earlier?.result.order.id }),
      });
      // The order now exists: any different order is a new attempt.
      idemKey.current = newIdempotencyKey();
      unpaid.current = { signature, result, at: Date.now() };
      await openPayment(result);
    } catch (err) {
      setBusy(false);
      setError(err instanceof StoreApiError ? err.message : 'Something went wrong. Please try again.');
    }
  };

  if (!ready || busy === 'done') {
    return (
      <>
        <SiteHeader chat={false} />
        <main className="container checkout-page checkout-loading" aria-busy="true">
          <Loader2 size={22} className="spin" />
        </main>
      </>
    );
  }

  if (cart.length === 0) {
    return (
      <>
        <SiteHeader chat={false} />
        <main className="order-done">
          <div className="order-done-head">
            <h1 className="font-serif">Your bag is empty</h1>
            <p>Add a bag you love, then come back here to check out.</p>
            <Link href="/#collection" className="btn-primary">
              Explore Handbags
            </Link>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <SiteHeader chat={false} />
      <main className="container checkout-page">
        <h1 className="font-serif">Checkout</h1>
        <form className="checkout-grid" onSubmit={placeOrder}>
          <div className="checkout-card">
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
          </div>

          <aside className="checkout-card checkout-aside">
            <h2>Order summary</h2>
            <ul className="checkout-items">
              {cart.map(({ product, variant, quantity }) => (
                <li key={variant.id}>
                  <span className="checkout-thumb">
                    <Image src={primaryImage(product).url} alt="" fill sizes="64px" />
                  </span>
                  <span className="checkout-item-name">
                    {product.name}
                    <small>
                      {variant.colorName} × {quantity}
                    </small>
                  </span>
                  <strong>{formatPrice(product.priceCents * quantity)}</strong>
                </li>
              ))}
            </ul>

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
                <span aria-live="polite">
                  {estimate.shippingFee === null ? 'Enter your pincode' : estimate.shippingFee === 0 ? 'Free' : formatPrice(estimate.shippingFee)}
                </span>
              </div>
              <div className="checkout-total">
                <span>{estimate.shippingFee === null ? 'Total before shipping' : 'Total'}</span>
                <span>{formatPrice(estimate.total)}</span>
              </div>
            </div>

            {!paymentsReady && <p className="form-error">Payments are not available right now. Please try again shortly.</p>}
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}

            <button type="submit" className="btn-primary" style={{ width: '100%' }} disabled={!!busy || !paymentsReady}>
              {busy ? (
                <>
                  <Loader2 size={15} className="spin" /> Opening payment…
                </>
              ) : (
                <>
                  <Lock size={14} /> {estimate.shippingFee === null ? 'Pay now' : `Pay ${formatPrice(estimate.total)}`}
                </>
              )}
            </button>
            <p className="checkout-secure">UPI, cards, net banking and wallets, securely through Razorpay</p>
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
          </aside>
        </form>
      </main>
    </>
  );
}
