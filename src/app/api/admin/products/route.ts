import { adminApi } from '@/lib/api';
import { json, parseQuery, readJson } from '@/lib/http';
import { createProduct, listAdminProducts } from '@/lib/services/adminCatalog';
import { productInput, productListQuery } from '@/lib/validators/catalog';

export const GET = adminApi(async (req) => json(await listAdminProducts(parseQuery(req, productListQuery))));

export const POST = adminApi(async (req, { admin }) => {
  const input = await readJson(req, productInput, 128 * 1024);
  return json({ product: await createProduct(input, admin) }, { status: 201 });
});
