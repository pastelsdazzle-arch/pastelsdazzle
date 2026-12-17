import { StorefrontClient } from '@/components/StorefrontClient';
import { getCategories, listProducts } from '@/lib/services/catalogService';

export default async function HomePage() {
  const [products, categories] = await Promise.all([
    listProducts(),
    getCategories(),
  ]);

  return <StorefrontClient initialProducts={products} categories={categories} />;
}
