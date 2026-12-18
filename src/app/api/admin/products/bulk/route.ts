import { adminApi } from '@/lib/api';
import { json, readJson } from '@/lib/http';
import { bulkProducts } from '@/lib/services/adminCatalog';
import { bulkProductsInput } from '@/lib/validators/catalog';

export const POST = adminApi(async (req, { admin }) => {
  const { ids, action } = await readJson(req, bulkProductsInput);
  return json(await bulkProducts(ids, action, admin));
});
