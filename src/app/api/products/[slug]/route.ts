import { publicApi } from '@/lib/api';
import { json, notFound } from '@/lib/http';
import { getProductBySlug } from '@/lib/services/catalogService';

export const GET = publicApi<{ slug: string }>(
  async (_req, { params }) => {
    const p = await getProductBySlug(params.slug.slice(0, 120));
    if (!p) throw notFound('Product not found');
    return json({ product: p }, { headers: { 'cache-control': 'public, s-maxage=300, stale-while-revalidate=600' } });
  },
  { limit: { name: 'catalog', max: 120, windowSec: 60 } }
);
