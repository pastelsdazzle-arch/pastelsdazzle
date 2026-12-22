import { runAfter } from '@/lib/after';
import { publicApi } from '@/lib/api';
import { ApiError, json, readJson } from '@/lib/http';
import { captureRazorpayPayment, fetchRazorpayPayment, verifyPaymentSignature } from '@/lib/integrations/razorpay';
import { markOrderPaid } from '@/lib/services/orders';
import { formatOrderNumber } from '@/lib/utils';
import { verifyPaymentInput } from '@/lib/validators/orders';

/**
 * Called by the browser after Razorpay reports success. Trust comes only from the HMAC signature, which cannot be
 * guessed, so the in-memory limit is enough here and the shopper does not wait for an extra database call.
 */
export const POST = publicApi(
  async (req) => {
    const b = await readJson(req, verifyPaymentInput, 4 * 1024);
    if (!verifyPaymentSignature(b.razorpayOrderId, b.razorpayPaymentId, b.razorpaySignature)) {
      throw new ApiError(400, 'Payment verification failed', 'invalid_signature');
    }
    const { order, changed } = await markOrderPaid({ razorpayOrderId: b.razorpayOrderId }, b.razorpayPaymentId, 'customer');
    if (changed) {
      // Accounts without automatic capture only approve the payment: collect it, after the shopper has their answer.
      runAfter(async () => {
        const p = await fetchRazorpayPayment(b.razorpayPaymentId);
        if (p.status === 'authorized') await captureRazorpayPayment(p.id, p.amount);
      });
    }
    return json({ orderNumber: formatOrderNumber(order.number), status: order.status, paymentStatus: order.paymentStatus });
  },
  { limit: { name: 'verify', max: 30, windowSec: 10 * 60 }, sameOrigin: true }
);
