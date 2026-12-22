import { runAfter } from '@/lib/after';
import { publicApi } from '@/lib/api';
import { razorpayConfigured } from '@/lib/config';
import { prisma } from '@/lib/db';
import { json, readJson } from '@/lib/http';
import { createOrder, expirePendingOrders } from '@/lib/services/orders';
import { checkoutInput } from '@/lib/validators/orders';

/**
 * Called once when the checkout page opens. An idle database takes a moment to wake, so it is woken while the
 * shopper fills in the form instead of after they press Pay.
 */
export const GET = publicApi(
  async () => {
    await prisma.$queryRaw`SELECT 1`.catch(() => {});
    return json({ online: razorpayConfigured() }, { headers: { 'cache-control': 'no-store' } });
  },
  { limit: { name: 'checkout-ready', max: 30, windowSec: 60 } }
);

/** Place an order. Prices are always recomputed from the database — the client only sends variant ids + quantities. */
export const POST = publicApi(
  async (req) => {
    const input = await readJson(req, checkoutInput, 16 * 1024);
    const key = req.headers.get('idempotency-key');
    if (key && !/^[A-Za-z0-9_-]{16,100}$/.test(key)) {
      return json({ error: { code: 'bad_request', message: 'Invalid Idempotency-Key' } }, { status: 400 });
    }
    const result = await createOrder(input, { idempotencyKey: key });
    // Free stock held by abandoned payments, without making this shopper wait.
    runAfter(() => expirePendingOrders(5));
    return json(result, { status: 201 });
  },
  { limit: { name: 'checkout', max: 10, windowSec: 10 * 60, store: 'db' }, sameOrigin: true }
);
