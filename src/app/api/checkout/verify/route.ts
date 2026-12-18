import { eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { orders } from '@/db/schema';
import { publicApi } from '@/lib/api';
import { ApiError, json, notFound, readJson } from '@/lib/http';
import { verifyPaymentSignature } from '@/lib/integrations/razorpay';
import { markOrderPaid } from '@/lib/services/orders';
import { formatOrderNumber } from '@/lib/utils';
import { verifyPaymentInput } from '@/lib/validators/orders';

/** Called by the browser after Razorpay checkout succeeds. Trust comes only from the HMAC signature. */
export const POST = publicApi(
  async (req) => {
    const b = await readJson(req, verifyPaymentInput, 4 * 1024);
    if (!verifyPaymentSignature(b.razorpayOrderId, b.razorpayPaymentId, b.razorpaySignature)) {
      throw new ApiError(400, 'Payment verification failed', 'invalid_signature');
    }
    const [o] = await db.select({ id: orders.id }).from(orders).where(eq(orders.razorpayOrderId, b.razorpayOrderId)).limit(1);
    if (!o) throw notFound('Order not found');
    const { order } = await markOrderPaid({ orderId: o.id }, b.razorpayPaymentId, 'customer');
    return json({ orderNumber: formatOrderNumber(order.number), status: order.status, paymentStatus: order.paymentStatus });
  },
  { limit: { name: 'verify', max: 20, windowSec: 10 * 60 }, sameOrigin: true }
);
