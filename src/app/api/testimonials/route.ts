import { publicApi } from '@/lib/api';
import { json } from '@/lib/http';
import { getPublicTestimonials } from '@/lib/services/content';

export const GET = publicApi(
  async () => json({ testimonials: await getPublicTestimonials() }, { headers: { 'cache-control': 'public, s-maxage=300, stale-while-revalidate=600' } }),
  { limit: { name: 'content', max: 120, windowSec: 60 } }
);
