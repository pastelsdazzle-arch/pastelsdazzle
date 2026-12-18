import { adminApi } from '@/lib/api';
import { json, parseQuery, readJson } from '@/lib/http';
import { createCoupon, listCoupons } from '@/lib/services/coupons';
import { couponInput, couponListQuery } from '@/lib/validators/marketing';

export const GET = adminApi(async (req) => json(await listCoupons(parseQuery(req, couponListQuery))));

export const POST = adminApi(async (req, { admin }) => {
  const input = await readJson(req, couponInput);
  return json({ coupon: await createCoupon(input, admin) }, { status: 201 });
});
