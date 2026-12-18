import { adminApi } from '@/lib/api';
import { json, parseId, readJson } from '@/lib/http';
import { deleteCategory, updateCategory } from '@/lib/services/adminCatalog';
import { categoryInput } from '@/lib/validators/catalog';

type P = { id: string };

export const PUT = adminApi<P>(async (req, { admin, params }) => {
  const input = await readJson(req, categoryInput);
  return json({ category: await updateCategory(parseId(params.id), input, admin) });
});

export const DELETE = adminApi<P>(async (_req, { admin, params }) => {
  await deleteCategory(parseId(params.id), admin);
  return json({ ok: true });
});
