import { createHmac, timingSafeEqual } from 'node:crypto';
import { config, razorpayConfigured } from '@/lib/config';
import { ApiError } from '@/lib/http';

const BASE = 'https://api.razorpay.com/v1';

function authHeader() {
  const { keyId, keySecret } = config.razorpay;
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;
}

async function call<T>(path: string, body?: unknown): Promise<T> {
  if (!razorpayConfigured()) throw new ApiError(503, 'Online payments are not configured yet', 'payments_unavailable');
  const res = await fetch(`${BASE}${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { Authorization: authHeader(), 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: { description?: string } };
  if (!res.ok) {
    console.error('[razorpay] error', res.status, data?.error?.description);
    throw new ApiError(502, 'Payment provider error', 'payment_provider_error');
  }
  return data;
}

export async function createRazorpayOrder(args: { amount: number; currency: string; receipt: string }) {
  return call<{ id: string; amount: number; currency: string }>('/orders', {
    amount: args.amount,
    currency: args.currency,
    receipt: args.receipt,
  });
}

export async function refundRazorpayPayment(paymentId: string, amount?: number) {
  return call<{ id: string }>(`/payments/${encodeURIComponent(paymentId)}/refund`, amount ? { amount } : {});
}

export interface RazorpayPayment {
  id: string;
  order_id: string | null;
  amount: number;
  status: 'created' | 'authorized' | 'captured' | 'refunded' | 'failed';
}

export const fetchRazorpayPayment = (paymentId: string) => call<RazorpayPayment>(`/payments/${encodeURIComponent(paymentId)}`);

export async function listRazorpayOrderPayments(orderId: string) {
  return (await call<{ items: RazorpayPayment[] }>(`/orders/${encodeURIComponent(orderId)}/payments`)).items ?? [];
}

/** Takes the money for a payment the bank has only approved so far (accounts without automatic capture). */
export const captureRazorpayPayment = (paymentId: string, amount: number) =>
  call<RazorpayPayment>(`/payments/${encodeURIComponent(paymentId)}/capture`, { amount, currency: config.currency });

const safeEqualHex = (a: string, b: string) => {
  const ba = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  return ba.length === bb.length && timingSafeEqual(ba, bb);
};

/** Checkout success signature: HMAC_SHA256(order_id|payment_id, key_secret). */
export function verifyPaymentSignature(orderId: string, paymentId: string, signature: string, secret = config.razorpay.keySecret) {
  if (!secret) return false;
  const expected = createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
  return safeEqualHex(expected, signature);
}

/** Webhook signature: HMAC_SHA256(raw body, webhook_secret). */
export function verifyWebhookSignature(rawBody: string, signature: string, secret = config.razorpay.webhookSecret) {
  if (!secret || !signature) return false;
  const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
  return safeEqualHex(expected, signature);
}
