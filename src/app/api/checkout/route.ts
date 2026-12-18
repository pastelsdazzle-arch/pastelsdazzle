import { publicApi } from '@/lib/api';
import { json, readJson } from '@/lib/http';
import { createOrder } from '@/lib/services/orders';
import { expirePendingOrders } from '@/lib/services/orders';
import { checkoutInput } from '@/lib/validators/orders';

/** Place an order. Prices are always recomputed from the database — the client only sends variant ids + quantities. */
export const POST = publicApi(
  async (req) => {
    const input = await readJson(req, checkoutInput, 16 * 1024);
    const key = req.headers.get('idempotency-key');
    if (key && !/^[A-Za-z0-9_-]{16,100}$/.test(key)) {
      return json({ error: { code: 'bad_request', message: 'Invalid Idempotency-Key' } }, { status: 400 });
    }
    // Opportunistically free stock held by abandoned payments (cheap, bounded).
    if (Math.random() < 0.2) await expirePendingOrders(10).catch(() => {});
    return json(await createOrder(input, { idempotencyKey: key }), { status: 201 });
  },
  { limit: { name: 'checkout', max: 10, windowSec: 10 * 60 }, sameOrigin: true }
);
