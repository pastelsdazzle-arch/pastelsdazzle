import { publicApi } from '@/lib/api';
import { json, notFound, parseQuery } from '@/lib/http';
import { trackOrder } from '@/lib/services/adminOrders';
import { parseOrderNumber } from '@/lib/utils';
import { trackOrderQuery } from '@/lib/validators/orders';

/** Strict limit: order-number + email/mobile lookup must not be enumerable. */
export const GET = publicApi(
  async (req) => {
    const q = parseQuery(req, trackOrderQuery);
    const n = parseOrderNumber(q.number);
    const order = n == null ? null : await trackOrder(n, q.contact);
    if (!order) throw notFound('We could not find an order with those details');
    return json({ order });
  },
  { limit: { name: 'track', max: 10, windowSec: 10 * 60, failOpen: false, store: 'db' } }
);
