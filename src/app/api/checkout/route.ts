import { publicApi } from '@/lib/api';
import { config, razorpayConfigured } from '@/lib/config';
import { json, readJson } from '@/lib/http';
import { createOrder, expirePendingOrders } from '@/lib/services/orders';
import { checkoutInput } from '@/lib/validators/orders';

/** Which payment methods the storefront may offer (no secrets: the Razorpay key id is public). */
export const GET = publicApi(
  async () =>
    json(
      {
        cod: config.codEnabled,
        codMaxTotal: config.codMaxTotal,
        online: razorpayConfigured(),
        shippingFee: config.shippingFee,
        freeShippingThreshold: config.freeShippingThreshold,
      },
      { headers: { 'cache-control': 'public, s-maxage=86400, stale-while-revalidate=604800' } }
    ),
  { limit: { name: 'checkout-options', max: 60, windowSec: 60 } }
);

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
  { limit: { name: 'checkout', max: 10, windowSec: 10 * 60, store: 'db' }, sameOrigin: true }
);
