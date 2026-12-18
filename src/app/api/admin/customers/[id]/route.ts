import { adminApi } from '@/lib/api';
import { json, notFound, parseId, readJson } from '@/lib/http';
import { getAdminCustomer, updateCustomer } from '@/lib/services/adminCustomers';
import { customerUpdateInput } from '@/lib/validators/orders';

type P = { id: string };

export const GET = adminApi<P>(async (_req, { params }) => {
  const data = await getAdminCustomer(parseId(params.id));
  if (!data) throw notFound('Customer not found');
  return json(data);
});

export const PATCH = adminApi<P>(async (req, { admin, params }) => {
  const id = parseId(params.id);
  await updateCustomer(id, await readJson(req, customerUpdateInput), admin);
  return json(await getAdminCustomer(id));
});
