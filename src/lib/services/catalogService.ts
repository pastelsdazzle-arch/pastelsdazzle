import { BAG_CATEGORIES, BAG_FIXTURES } from '@/lib/fixtures/bags';
import type { BagCategorySlug, CategoryOption, Product } from '@/lib/types/catalog';

const IS_UI_PREVIEW = process.env.NEXT_PUBLIC_UI_PREVIEW !== 'false';

export interface ListProductsParams {
  category?: BagCategorySlug;
  query?: string;
  sort?: 'featured' | 'price-asc' | 'price-desc' | 'rating';
}

export async function getCategories(): Promise<CategoryOption[]> {
  if (IS_UI_PREVIEW) {
    return BAG_CATEGORIES;
  }
  return BAG_CATEGORIES;
}

export async function listProducts(params: ListProductsParams = {}): Promise<Product[]> {
  const { category = 'all', query = '', sort = 'featured' } = params;

  const source = IS_UI_PREVIEW ? BAG_FIXTURES : BAG_FIXTURES;
  const normalizedQuery = query.trim().toLowerCase();

  const filtered = source.filter((item) => {
    const matchesCategory = category === 'all' || item.categorySlug === category;
    const matchesQuery =
      !normalizedQuery ||
      item.name.toLowerCase().includes(normalizedQuery) ||
      item.subtitle.toLowerCase().includes(normalizedQuery) ||
      item.material.toLowerCase().includes(normalizedQuery) ||
      item.categoryName.toLowerCase().includes(normalizedQuery);
    return matchesCategory && matchesQuery;
  });

  return [...filtered].sort((a, b) => {
    if (sort === 'price-asc') return a.priceCents - b.priceCents;
    if (sort === 'price-desc') return b.priceCents - a.priceCents;
    if (sort === 'rating') return b.rating - a.rating;
    return Number(b.featured) - Number(a.featured);
  });
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  const source = IS_UI_PREVIEW ? BAG_FIXTURES : BAG_FIXTURES;
  return source.find((item) => item.slug === slug) ?? null;
}

export function formatPrice(priceCents: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(priceCents / 100);
}

export function getDiscountPercent(
  priceCents: number,
  compareAtPriceCents: number
): number {
  if (!compareAtPriceCents || compareAtPriceCents <= priceCents) return 0;
  return Math.round(((compareAtPriceCents - priceCents) / compareAtPriceCents) * 100);
}
