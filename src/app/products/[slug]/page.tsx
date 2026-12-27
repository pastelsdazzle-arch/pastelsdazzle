import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { JsonLd } from '@/components/JsonLd';
import { ProductDetailClient } from '@/components/ProductDetailClient';
import { getProductBySlug, listProducts } from '@/lib/services/catalogService';
import { productJsonLd, productMetadata } from '@/lib/seo';

/**
 * Product pages are pre-rendered and served from the CDN; a new product is rendered on its first
 * visit and then cached. Admin edits and orders expire them through the catalogue cache tag.
 */
export const revalidate = 3600;
export const dynamicParams = true;

export async function generateStaticParams() {
  return (await listProducts()).map((p) => ({ slug: p.slug }));
}

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const product = await getProductBySlug((await params).slug);
  if (!product) notFound();
  return productMetadata(product);
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const [product, allProducts] = await Promise.all([
    getProductBySlug(slug),
    listProducts(),
  ]);

  if (!product) {
    notFound();
  }

  const relatedProducts = allProducts
    .filter((p) => p.id !== product.id)
    .slice(0, 4);

  return (
    <>
      <JsonLd data={productJsonLd(product)} />
      <ProductDetailClient product={product} relatedProducts={relatedProducts} />
    </>
  );
}
