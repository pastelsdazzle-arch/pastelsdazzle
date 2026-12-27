/** Browser-side helper that opens the Razorpay payment window (same setup as our other shops). */

export interface RazorpaySuccess {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
  close: () => void;
  on: (event: 'payment.failed', cb: (r: { error?: { description?: string } }) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

export interface PaymentSession {
  keyId: string;
  razorpayOrderId: string;
  amount: number;
  currency: string;
  orderNumber: string;
  prefill: { name: string; email?: string; contact: string };
}

let script: Promise<boolean> | null = null;

/** Loads Razorpay's script. Called when checkout opens, so the payment window appears without a wait. */
export function loadRazorpay(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  script ??= new Promise<boolean>((resolve) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.async = true;
    s.onload = () => resolve(Boolean(window.Razorpay));
    s.onerror = () => {
      script = null;
      s.remove();
      resolve(false);
    };
    document.body.appendChild(s);
  });
  return script;
}

/**
 * Watches for the payment while Razorpay's window is open, because Razorpay itself reports it about ten seconds late.
 * Checks quickly just after the shopper comes back from their bank or UPI app, slowly otherwise, and not at all while
 * the page is in the background.
 */
function watchPayment(isPaid: () => Promise<boolean>, onPaid: () => void): () => void {
  const started = Date.now();
  let stopped = false;
  let away = false;
  let quickUntil = 0;
  let lastCheck = started;
  const tick = async () => {
    if (stopped || Date.now() - started > 15 * 60_000) return;
    const now = Date.now();
    const here = document.visibilityState === 'visible' && document.hasFocus();
    if (here && away) quickUntil = now + 30_000;
    away = !here;
    const gap = now < quickUntil ? 1000 : 5000;
    if (document.visibilityState === 'visible' && now - lastCheck >= gap) {
      const paid = await isPaid();
      lastCheck = Date.now();
      if (stopped) return;
      if (paid) return onPaid();
    }
    setTimeout(tick, 250);
  };
  setTimeout(tick, 250);
  return () => {
    stopped = true;
  };
}

/** Opens the payment window. Failed attempts can be retried inside it; we only hear about success or closing. */
export async function payWithRazorpay(
  s: PaymentSession,
  cb: {
    /** `r` is missing when our server confirmed the payment before Razorpay's window reported it. */
    onSuccess: (r?: RazorpaySuccess) => void;
    onDismiss: () => void;
    onLoadError: () => void;
    isPaid: () => Promise<boolean>;
  }
) {
  if (!(await loadRazorpay()) || !window.Razorpay) return cb.onLoadError();
  let finished = false;
  const finish = (r?: RazorpaySuccess) => {
    if (finished) return;
    finished = true;
    stopWatching();
    cb.onSuccess(r);
  };
  const rzp = new window.Razorpay({
    key: s.keyId,
    order_id: s.razorpayOrderId,
    amount: s.amount,
    currency: s.currency,
    name: 'Pastels Dazzle',
    image: `${window.location.origin}/images/logo-icon.png`,
    description: `Order ${s.orderNumber}`,
    prefill: s.prefill,
    notes: { order: s.orderNumber },
    theme: { color: '#8C4A3B' },
    retry: { enabled: true, max_count: 4 },
    handler: finish,
    modal: {
      ondismiss: async () => {
        if (finished) return;
        stopWatching();
        // Closed by the shopper: make sure they had not already paid before saying otherwise.
        if (await cb.isPaid()) return finish();
        if (!finished) cb.onDismiss();
      },
      confirm_close: true,
    },
  });
  const stopWatching = watchPayment(cb.isPaid, () => {
    finish();
    rzp.close();
    // Razorpay ignores close() while it shows "Confirming payment", so put its window away ourselves.
    document.querySelectorAll<HTMLElement>('.razorpay-container').forEach((el) => {
      el.style.display = 'none';
    });
    document.body.style.overflow = '';
  });
  rzp.open();
}
