import { adminApi } from '@/lib/api';
import { json, notFound, parseId, readJson } from '@/lib/http';
import { deleteProduct, getAdminProduct, updateProduct } from '@/lib/services/adminCatalog';
import { productInput } from '@/lib/validators/catalog';

type P = { id: string };

export const GET = adminApi<P>(async (_req, { params }) => {
  const p = await getAdminProduct(parseId(params.id));
  if (!p) throw notFound('Product not found');
  return json({ product: p });
});

export const PUT = adminApi<P>(async (req, { admin, params }) => {
  const input = await readJson(req, productInput, 128 * 1024);
  return json({ product: await updateProduct(parseId(params.id), input, admin) });
});

export const DELETE = adminApi<P>(async (_req, { admin, params }) => json(await deleteProduct(parseId(params.id), admin)));
