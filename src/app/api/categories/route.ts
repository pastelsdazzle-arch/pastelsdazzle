import { publicApi } from '@/lib/api';
import { json } from '@/lib/http';
import { getCategories } from '@/lib/services/catalogService';

export const GET = publicApi(
  async () =>
    json({ categories: await getCategories() }, { headers: { 'cache-control': 'public, s-maxage=300, stale-while-revalidate=600' } }),
  { limit: { name: 'catalog', max: 120, windowSec: 60 } }
);
