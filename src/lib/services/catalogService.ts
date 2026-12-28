import 'server-only';
import { unstable_cache } from 'next/cache';
import { prisma } from '@/lib/db';
import { BAG_CATEGORIES, BAG_FIXTURES } from '@/lib/fixtures/bags';
import { CATALOG_TAG } from '@/lib/cache';
import type { CategoryOption, Product } from '@/lib/types/catalog';

/**
 * Demo mode serves the bundled fixtures instead of the database. It is OFF unless
 * NEXT_PUBLIC_UI_PREVIEW is exactly "true", so a missing variable can never put the live shop in demo mode.
 */
const IS_UI_PREVIEW = process.env.NEXT_PUBLIC_UI_PREVIEW === 'true';

export interface ListProductsParams {
  category?: string;
  query?: string;
  sort?: 'featured' | 'price-asc' | 'price-desc' | 'rating';
}

/** Single DB read of the full live catalogue. */
export async function loadCatalogFromDb(): Promise<{ categories: CategoryOption[]; products: Product[] }> {
  const [cats, rows] = await Promise.all([
    prisma.category.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] }),
    prisma.product.findMany({
      where: { status: 'active', OR: [{ categoryId: null }, { category: { isActive: true } }] },
      orderBy: { createdAt: 'asc' },
      include: {
        category: { select: { slug: true, name: true } },
        images: { orderBy: { sortOrder: 'asc' } },
        variants: { where: { isActive: true }, orderBy: { sortOrder: 'asc' } },
      },
    }),
  ]);

  const list: Product[] = rows.map((p) => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    subtitle: p.subtitle,
    description: p.description,
    priceCents: p.price,
    compareAtPriceCents: p.compareAtPrice,
    badge: p.badge,
    categorySlug: p.category?.slug ?? 'uncategorised',
    categoryName: p.category?.name ?? 'Uncategorised',
    material: p.material,
    dimensions: p.dimensions,
    weight: p.weight,
    weightGrams: p.weightGrams,
    careInstructions: p.careInstructions,
    highlights: p.highlights,
    rating: p.rating,
    reviewCount: p.reviewCount,
    featured: p.featured,
    images: p.images.map((i) => ({ id: i.id, productId: p.id, url: i.url, alt: i.alt || p.name, isPrimary: i.isPrimary, variantId: i.variantId })),
    variants: p.variants.map((v) => ({
      id: v.id,
      productId: p.id,
      colorName: v.colorName,
      colorHex: v.colorHex,
      sku: v.sku,
      stock: v.stock,
    })),
  }));

  return {
    categories: [{ slug: 'all', label: 'All Silhouettes' }, ...cats.map((c) => ({ slug: c.slug, label: c.name, imageUrl: c.imageUrl }))],
    products: list,
  };
}

/**
 * Cached and tag-invalidated by every admin write and every order (stock changes), so storefront
 * traffic almost never reaches the database. The hourly expiry is only a safety net.
 */
const getCatalog = unstable_cache(loadCatalogFromDb, ['storefront-catalog-v4'], {
  tags: [CATALOG_TAG],
  revalidate: 3600,
});

async function source() {
  return IS_UI_PREVIEW ? { categories: BAG_CATEGORIES, products: BAG_FIXTURES } : getCatalog();
}

export async function getCategories(): Promise<CategoryOption[]> {
  return (await source()).categories;
}

export function filterProducts(all: Product[], params: ListProductsParams = {}): Product[] {
  const { category = 'all', query = '', sort = 'featured' } = params;
  const q = query.trim().toLowerCase();
  const filtered = all.filter((item) => {
    const matchesCategory = category === 'all' || item.categorySlug === category;
    const matchesQuery =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.subtitle.toLowerCase().includes(q) ||
      item.material.toLowerCase().includes(q) ||
      item.categoryName.toLowerCase().includes(q);
    return matchesCategory && matchesQuery;
  });
  return [...filtered].sort((a, b) => {
    if (sort === 'price-asc') return a.priceCents - b.priceCents;
    if (sort === 'price-desc') return b.priceCents - a.priceCents;
    if (sort === 'rating') return b.rating - a.rating;
    return Number(b.featured) - Number(a.featured);
  });
}

export async function listProducts(params: ListProductsParams = {}): Promise<Product[]> {
  return filterProducts((await source()).products, params);
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  return (await source()).products.find((item) => item.slug === slug) ?? null;
}
