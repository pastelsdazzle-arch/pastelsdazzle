import type { Metadata } from 'next';
import { JsonLd } from '@/components/JsonLd';
import { StorefrontClient } from '@/components/StorefrontClient';
import { getPublicReels, getPublicTestimonials } from '@/lib/services/content';
import { getCategories, listProducts } from '@/lib/services/catalogService';
import { shopJsonLd } from '@/lib/seo';

export const metadata: Metadata = { alternates: { canonical: '/' } };

const IS_UI_PREVIEW = process.env.NEXT_PUBLIC_UI_PREVIEW === 'true';

/**
 * Static, CDN-cached homepage. Admin edits and orders expire it instantly through cache tags,
 * so the hourly refresh is only a safety net (keeps Vercel function runs and Neon wake-ups rare).
 */
export const revalidate = 3600;

export default async function HomePage() {
  const [products, categories, testimonials, reels] = await Promise.all([
    listProducts(),
    getCategories(),
    IS_UI_PREVIEW ? undefined : getPublicTestimonials(),
    IS_UI_PREVIEW ? undefined : getPublicReels(),
  ]);

  return (
    <>
      <JsonLd data={shopJsonLd()} />
      <StorefrontClient initialProducts={products} categories={categories} testimonials={testimonials} reels={reels} />
    </>
  );
}
