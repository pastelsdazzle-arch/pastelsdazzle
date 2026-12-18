import { adminApi } from '@/lib/api';
import { json, parseId, readJson } from '@/lib/http';
import { deleteCoupon, getCoupon, updateCoupon } from '@/lib/services/coupons';
import { couponInput } from '@/lib/validators/marketing';

type P = { id: string };

export const GET = adminApi<P>(async (_req, { params }) => json({ coupon: await getCoupon(parseId(params.id)) }));

export const PUT = adminApi<P>(async (req, { admin, params }) => {
  const input = await readJson(req, couponInput);
  return json({ coupon: await updateCoupon(parseId(params.id), input, admin) });
});

export const DELETE = adminApi<P>(async (_req, { admin, params }) => {
  await deleteCoupon(parseId(params.id), admin);
  return json({ ok: true });
});
