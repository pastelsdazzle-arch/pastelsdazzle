import type { MetadataRoute } from 'next';
import { INFO_LINKS, POLICY_LINKS } from '@/lib/business';
import { config } from '@/lib/config';
import { listProducts } from '@/lib/services/catalogService';

/** Regenerated at most once a day (and served from the CDN in between). */
export const revalidate = 86_400;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = config.siteUrl.replace(/\/$/, '');
  const products = await listProducts().catch(() => []);
  return [
    { url: `${base}/`, changeFrequency: 'daily', priority: 1 },
    ...products.map((p) => ({ url: `${base}/products/${p.slug}`, changeFrequency: 'weekly' as const, priority: 0.8 })),
    ...[...INFO_LINKS, ...POLICY_LINKS].map((l) => ({ url: `${base}${l.href}`, changeFrequency: 'yearly' as const, priority: 0.3 })),
  ];
}
