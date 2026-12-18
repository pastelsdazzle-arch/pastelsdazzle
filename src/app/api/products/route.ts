import { publicApi } from '@/lib/api';
import { json, parseQuery } from '@/lib/http';
import { listProducts } from '@/lib/services/catalogService';
import { publicProductsQuery } from '@/lib/validators/catalog';

export const GET = publicApi(
  async (req) => {
    const q = parseQuery(req, publicProductsQuery);
    const all = await listProducts({ category: q.category, query: q.q, sort: q.sort });
    return json(
      { total: all.length, products: all.slice(q.offset, q.offset + q.limit) },
      { headers: { 'cache-control': 'public, s-maxage=300, stale-while-revalidate=600' } }
    );
  },
  { limit: { name: 'catalog', max: 120, windowSec: 60 } }
);
