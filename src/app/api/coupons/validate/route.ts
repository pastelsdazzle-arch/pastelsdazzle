import { publicApi } from '@/lib/api';
import { json, readJson } from '@/lib/http';
import { previewCoupon } from '@/lib/services/coupons';
import { couponPreviewInput } from '@/lib/validators/marketing';

/** Cart "apply coupon" check. Tight limit: codes must not be brute-forceable. */
export const POST = publicApi(
  async (req) => {
    const input = await readJson(req, couponPreviewInput, 8 * 1024);
    return json({ coupon: await previewCoupon(input.code, input.items, { email: input.email, phone: input.phone }) });
  },
  { limit: { name: 'coupon', max: 15, windowSec: 10 * 60, failOpen: false, store: 'db' }, sameOrigin: true }
);
