import { StorefrontClient } from '@/components/StorefrontClient';
import { getPublicReels, getPublicTestimonials } from '@/lib/services/content';
import { getCategories, listProducts } from '@/lib/services/catalogService';

const IS_UI_PREVIEW = process.env.NEXT_PUBLIC_UI_PREVIEW !== 'false';

/** Re-render the static homepage at least every 5 minutes (admin edits also revalidate it by cache tag). */
export const revalidate = 300;

export default async function HomePage() {
  const [products, categories, testimonials, reels] = await Promise.all([
    listProducts(),
    getCategories(),
    IS_UI_PREVIEW ? undefined : getPublicTestimonials(),
    IS_UI_PREVIEW ? undefined : getPublicReels(),
  ]);

  return <StorefrontClient initialProducts={products} categories={categories} testimonials={testimonials} reels={reels} />;
}
