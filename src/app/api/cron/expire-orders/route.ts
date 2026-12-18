import { timingSafeEqual } from 'node:crypto';
import { errorResponse, json } from '@/lib/http';
import { expirePendingOrders } from '@/lib/services/orders';

/** Vercel Cron: releases stock held by abandoned online payments. Secured with CRON_SECRET. */
export async function GET(req: Request) {
  try {
    const secret = process.env.CRON_SECRET;
    const given = req.headers.get('authorization') ?? '';
    const expected = `Bearer ${secret}`;
    const ok = !!secret && given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected));
    if (!ok) return json({ error: 'unauthorized' }, { status: 401 });
    return json({ expired: await expirePendingOrders(200) });
  } catch (e) {
    return errorResponse(e);
  }
}
