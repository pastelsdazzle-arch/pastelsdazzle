import { publicApi } from '@/lib/api';
import { config } from '@/lib/config';
import { badRequest, json } from '@/lib/http';

/**
 * Serviceability check. Currently validates the Indian pincode format and returns the
 * configured delivery window; plug a courier serviceability API in here when one is chosen.
 */
export const GET = publicApi<{ pin: string }>(
  async (_req, { params }) => {
    if (!/^[1-9]\d{5}$/.test(params.pin)) throw badRequest('Enter a valid 6-digit pincode');
    return json(
      { pincode: params.pin, serviceable: true, minDays: config.deliveryDaysMin, maxDays: config.deliveryDaysMax },
      { headers: { 'cache-control': 'public, s-maxage=86400, stale-while-revalidate=604800' } }
    );
  },
  { limit: { name: 'pincode', max: 60, windowSec: 60 } }
);
