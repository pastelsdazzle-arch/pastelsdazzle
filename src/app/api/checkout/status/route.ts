import { publicApi } from '@/lib/api';
import { json, readJson } from '@/lib/http';
import { confirmIfPaid } from '@/lib/services/orders';
import { formatOrderNumber } from '@/lib/utils';
import { paymentStatusInput } from '@/lib/validators/orders';

/**
 * Asked by the checkout page while Razorpay's window is open. Razorpay keeps its own "Confirming payment" screen up
 * for about ten seconds after the money has arrived; asking Razorpay directly lets us show the confirmation at once.
 * Trust comes from Razorpay's answer, never from the browser. The database is only used once the payment exists.
 */
export const POST = publicApi(
  async (req) => {
    const { razorpayOrderId } = await readJson(req, paymentStatusInput, 1024);
    const order = await confirmIfPaid({ razorpayOrderId });
    // A payment that arrives after the order was closed is refunded, not confirmed.
    if (!order || order.status === 'cancelled') return json({ paid: false });
    return json({ paid: true, orderNumber: formatOrderNumber(order.number), status: order.status });
  },
  { limit: { name: 'payment-status', max: 300, windowSec: 10 * 60 }, sameOrigin: true }
);
