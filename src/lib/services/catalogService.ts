import 'server-only';
import { unstable_cache } from 'next/cache';
import { and, asc, eq, inArray, isNull, or } from 'drizzle-orm';
import { db } from '@/db/client';
import { categories, productImages, productVariants, products } from '@/db/schema';
import { BAG_CATEGORIES, BAG_FIXTURES } from '@/lib/fixtures/bags';
import { CATALOG_TAG } from '@/lib/cache';
import type { CategoryOption, Product } from '@/lib/types/catalog';

/** UI preview mode serves the bundled fixtures; set NEXT_PUBLIC_UI_PREVIEW=false to read the database. */
const IS_UI_PREVIEW = process.env.NEXT_PUBLIC_UI_PREVIEW !== 'false';

export interface ListProductsParams {
  category?: string;
  query?: string;
  sort?: 'featured' | 'price-asc' | 'price-desc' | 'rating';
}

/** Single DB read of the full live catalogue (3 queries). */
export async function loadCatalogFromDb(): Promise<{ categories: CategoryOption[]; products: Product[] }> {
  const cats = await db
    .select()
    .from(categories)
    .where(eq(categories.isActive, true))
    .orderBy(asc(categories.sortOrder), asc(categories.name));

  const rows = await db
    .select({ p: products, categorySlug: categories.slug, categoryName: categories.name })
    .from(products)
    .leftJoin(categories, eq(categories.id, products.categoryId))
    .where(and(eq(products.status, 'active'), or(isNull(products.categoryId), eq(categories.isActive, true))))
    .orderBy(asc(products.createdAt));

  const ids = rows.map((r) => r.p.id);
  const [imgs, vars] = ids.length
    ? await Promise.all([
        db.select().from(productImages).where(inArray(productImages.productId, ids)).orderBy(asc(productImages.sortOrder)),
        db
          .select()
          .from(productVariants)
          .where(and(inArray(productVariants.productId, ids), eq(productVariants.isActive, true)))
          .orderBy(asc(productVariants.sortOrder)),
      ])
    : [[], []];

  const list: Product[] = rows.map(({ p, categorySlug, categoryName }) => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    subtitle: p.subtitle,
    description: p.description,
    priceCents: p.price,
    compareAtPriceCents: p.compareAtPrice,
    badge: p.badge,
    categorySlug: categorySlug ?? 'uncategorised',
    categoryName: categoryName ?? 'Uncategorised',
    material: p.material,
    dimensions: p.dimensions,
    weight: p.weight,
    careInstructions: p.careInstructions,
    highlights: p.highlights,
    rating: p.rating,
    reviewCount: p.reviewCount,
    featured: p.featured,
    images: imgs
      .filter((i) => i.productId === p.id)
      .map((i) => ({ id: i.id, productId: p.id, url: i.url, alt: i.alt || p.name, isPrimary: i.isPrimary })),
    variants: vars
      .filter((v) => v.productId === p.id)
      .map((v) => ({ id: v.id, productId: p.id, colorName: v.colorName, colorHex: v.colorHex, sku: v.sku, stock: v.stock })),
  }));

  return {
    categories: [{ slug: 'all', label: 'All Silhouettes' }, ...cats.map((c) => ({ slug: c.slug, label: c.name }))],
    products: list,
  };
}

/**
 * Cached for 5 min and tag-invalidated by every admin write, so storefront traffic costs
 * ~1 DB round (3 queries) per few minutes instead of per page view.
 */
const getCatalog = unstable_cache(loadCatalogFromDb, ['storefront-catalog-v1'], {
  tags: [CATALOG_TAG],
  revalidate: 300,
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
