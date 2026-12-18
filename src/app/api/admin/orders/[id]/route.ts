import { adminApi } from '@/lib/api';
import { json, notFound, parseId } from '@/lib/http';
import { getAdminOrder } from '@/lib/services/adminOrders';

export const GET = adminApi<{ id: string }>(async (_req, { params }) => {
  const data = await getAdminOrder(parseId(params.id));
  if (!data) throw notFound('Order not found');
  return json(data);
});
