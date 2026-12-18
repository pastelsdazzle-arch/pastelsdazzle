import { adminApi } from '@/lib/api';
import { json, parseId, readJson } from '@/lib/http';
import { getAdminOrder } from '@/lib/services/adminOrders';
import { applyOrderAction } from '@/lib/services/orders';
import { orderActionInput } from '@/lib/validators/orders';

export const POST = adminApi<{ id: string }>(async (req, { admin, params }) => {
  const id = parseId(params.id);
  const action = await readJson(req, orderActionInput);
  await applyOrderAction(id, action, admin);
  return json(await getAdminOrder(id));
});
