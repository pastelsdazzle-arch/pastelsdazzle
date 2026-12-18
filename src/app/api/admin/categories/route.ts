import { adminApi } from '@/lib/api';
import { json, readJson } from '@/lib/http';
import { createCategory, listAdminCategories } from '@/lib/services/adminCatalog';
import { categoryInput } from '@/lib/validators/catalog';

export const GET = adminApi(async () => json({ categories: await listAdminCategories() }));

export const POST = adminApi(async (req, { admin }) => {
  const input = await readJson(req, categoryInput);
  return json({ category: await createCategory(input, admin) }, { status: 201 });
});
