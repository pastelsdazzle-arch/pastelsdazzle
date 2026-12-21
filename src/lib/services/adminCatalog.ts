import 'server-only';
import { and, asc, desc, eq, exists, ilike, inArray, ne, or, sql, type SQL } from 'drizzle-orm';
import { db, type DbOrTx } from '@/db/client';
import { col } from '@/db/qualify';
import {
  categories,
  orderItems,
  productImages,
  productVariants,
  products,
} from '@/db/schema';
import type { AdminIdentity } from '@/lib/auth/guard';
import { bustCatalog } from '@/lib/cache';
import { config } from '@/lib/config';
import { ApiError, conflict, notFound } from '@/lib/http';
import { destroyImages, isAllowedImage } from '@/lib/integrations/cloudinary';
import { runAfter } from '@/lib/after';
import { escapeLike, isUniqueViolation, pageParams, slugify } from '@/lib/utils';
import type { CategoryInput, ProductInput } from '@/lib/validators/catalog';
import { audit } from './audit';

/* ───────────────────────────── helpers ───────────────────────────── */

async function uniqueSlug(conn: DbOrTx, table: typeof products | typeof categories, base: string, excludeId?: string) {
  const root = base || 'item';
  const rows = await conn
    .select({ slug: table.slug })
    .from(table)
    .where(and(ilike(table.slug, `${escapeLike(root)}%`), excludeId ? ne(table.id, excludeId) : undefined));
  const taken = new Set(rows.map((r) => r.slug));
  if (!taken.has(root)) return root;
  for (let i = 2; i < 1000; i++) if (!taken.has(`${root}-${i}`)) return `${root}-${i}`;
  return `${root}-${Date.now()}`;
}

function assertImages(images: ProductInput['images'] | { url: string; publicId?: string | null }[]) {
  for (const img of images) {
    if (!isAllowedImage(img.url, img.publicId)) {
      throw new ApiError(422, 'Image must be uploaded through the admin uploader', 'invalid_image', { url: img.url });
    }
  }
}

function mapDbError(e: unknown): never {
  if (isUniqueViolation(e, 'product_variants_sku_uq')) throw conflict('One of the SKUs is already used by another product');
  if (isUniqueViolation(e, 'products_slug_uq')) throw conflict('That slug is already used by another product');
  if (isUniqueViolation(e, 'categories_slug_uq')) throw conflict('That slug is already used by another category');
  throw e;
}

/* ───────────────────────────── products ───────────────────────────── */

const totalStockSql = sql<number>`coalesce((select sum(v.stock) from ${productVariants} v where v.product_id = ${col(products.id)} and v.is_active), 0)::int`;

export interface ProductListQuery {
  page?: number;
  perPage?: number;
  q?: string;
  categoryId?: string;
  status?: 'draft' | 'active' | 'archived';
  stock?: 'low' | 'out';
  sort?: 'newest' | 'name' | 'price-asc' | 'price-desc';
}

export async function listAdminProducts(query: ProductListQuery) {
  const { page, perPage, offset } = pageParams(query.page, query.perPage, 100);
  const conds: (SQL | undefined)[] = [];
  if (query.q) {
    const like = `%${escapeLike(query.q)}%`;
    conds.push(
      or(
        ilike(products.name, like),
        ilike(products.slug, like),
        exists(
          db
            .select({ one: sql`1` })
            .from(productVariants)
            .where(and(eq(productVariants.productId, products.id), ilike(productVariants.sku, like)))
        )
      )
    );
  }
  if (query.categoryId) conds.push(eq(products.categoryId, query.categoryId));
  if (query.status) conds.push(eq(products.status, query.status));
  if (query.stock === 'out') conds.push(sql`${totalStockSql} = 0`);
  if (query.stock === 'low') conds.push(sql`${totalStockSql} > 0 and ${totalStockSql} <= ${config.lowStockThreshold}`);
  const where = and(...conds);

  const order =
    query.sort === 'name'
      ? asc(products.name)
      : query.sort === 'price-asc'
        ? asc(products.price)
        : query.sort === 'price-desc'
          ? desc(products.price)
          : desc(products.createdAt);

  const [rows, [{ count }]] = await Promise.all([
    db
      .select({
        id: products.id,
        slug: products.slug,
        name: products.name,
        price: products.price,
        compareAtPrice: products.compareAtPrice,
        status: products.status,
        featured: products.featured,
        createdAt: products.createdAt,
        categoryName: categories.name,
        stock: totalStockSql,
        variantCount: sql<number>`(select count(*) from ${productVariants} v where v.product_id = ${col(products.id)})::int`,
        image: sql<string | null>`(select i.url from ${productImages} i where i.product_id = ${col(products.id)} order by i.is_primary desc, i.sort_order asc limit 1)`,
      })
      .from(products)
      .leftJoin(categories, eq(categories.id, products.categoryId))
      .where(where)
      .orderBy(order, asc(products.id))
      .limit(perPage)
      .offset(offset),
    db.select({ count: sql<number>`count(*)::int` }).from(products).where(where),
  ]);
  return { rows, total: count, page, perPage, pages: Math.max(1, Math.ceil(count / perPage)) };
}

export async function getAdminProduct(id: string) {
  const [p] = await db.select().from(products).where(eq(products.id, id)).limit(1);
  if (!p) return null;
  const [images, variants] = await Promise.all([
    db.select().from(productImages).where(eq(productImages.productId, id)).orderBy(asc(productImages.sortOrder)),
    db.select().from(productVariants).where(eq(productVariants.productId, id)).orderBy(asc(productVariants.sortOrder)),
  ]);
  return { ...p, images, variants };
}

async function assertCategory(conn: DbOrTx, categoryId: string | null) {
  if (!categoryId) return;
  const [c] = await conn.select({ id: categories.id }).from(categories).where(eq(categories.id, categoryId)).limit(1);
  if (!c) throw new ApiError(422, 'Category does not exist', 'invalid_category');
}

export async function createProduct(input: ProductInput, admin: AdminIdentity) {
  assertImages(input.images);
  try {
    const id = await db.transaction(async (tx) => {
      await assertCategory(tx, input.categoryId);
      const slug = input.slug ?? (await uniqueSlug(tx, products, slugify(input.name)));
      const [p] = await tx
        .insert(products)
        .values({
          slug,
          name: input.name,
          subtitle: input.subtitle,
          description: input.description,
          price: input.price,
          compareAtPrice: input.compareAtPrice,
          badge: input.badge || null,
          categoryId: input.categoryId,
          material: input.material,
          dimensions: input.dimensions,
          weight: input.weight,
          careInstructions: input.careInstructions,
          highlights: input.highlights,
          rating: input.rating,
          reviewCount: input.reviewCount,
          featured: input.featured,
          status: input.status,
        })
        .returning({ id: products.id });
      if (input.images.length) {
        await tx.insert(productImages).values(
          input.images.map((img, i) => ({
            productId: p.id,
            url: img.url,
            publicId: img.publicId ?? null,
            alt: img.alt || input.name,
            isPrimary: i === 0,
            sortOrder: i,
            width: img.width ?? null,
            height: img.height ?? null,
          }))
        );
      }
      if (input.variants.length) {
        await tx.insert(productVariants).values(
          input.variants.map((v, i) => ({
            productId: p.id,
            colorName: v.colorName,
            colorHex: v.colorHex,
            sku: v.sku,
            stock: v.stock,
            isActive: v.isActive,
            sortOrder: i,
          }))
        );
      }
      await audit(admin, 'product.create', 'product', p.id, { name: input.name }, tx);
      return p.id;
    });
    bustCatalog();
    return (await getAdminProduct(id))!;
  } catch (e) {
    return mapDbError(e);
  }
}

export async function updateProduct(id: string, input: ProductInput, admin: AdminIdentity) {
  assertImages(input.images);
  const removedPublicIds: string[] = [];
  try {
    await db.transaction(async (tx) => {
      const [existing] = await tx.select().from(products).where(eq(products.id, id)).for('update').limit(1);
      if (!existing) throw notFound('Product not found');
      await assertCategory(tx, input.categoryId);

      const slug = input.slug ?? existing.slug;
      await tx
        .update(products)
        .set({
          slug,
          name: input.name,
          subtitle: input.subtitle,
          description: input.description,
          price: input.price,
          compareAtPrice: input.compareAtPrice,
          badge: input.badge || null,
          categoryId: input.categoryId,
          material: input.material,
          dimensions: input.dimensions,
          weight: input.weight,
          careInstructions: input.careInstructions,
          highlights: input.highlights,
          rating: input.rating,
          reviewCount: input.reviewCount,
          featured: input.featured,
          status: input.status,
          updatedAt: new Date(),
        })
        .where(eq(products.id, id));

      /* images: diff by id */
      const currentImgs = await tx.select().from(productImages).where(eq(productImages.productId, id));
      const keepImgIds = new Set(input.images.filter((i) => i.id).map((i) => i.id!));
      const dropImgs = currentImgs.filter((i) => !keepImgIds.has(i.id));
      if (dropImgs.length) {
        await tx.delete(productImages).where(inArray(productImages.id, dropImgs.map((i) => i.id)));
        removedPublicIds.push(...dropImgs.map((i) => i.publicId).filter((p): p is string => !!p));
      }
      for (const [i, img] of input.images.entries()) {
        const values = {
          url: img.url,
          publicId: img.publicId ?? null,
          alt: img.alt || input.name,
          isPrimary: i === 0,
          sortOrder: i,
          width: img.width ?? null,
          height: img.height ?? null,
        };
        if (img.id && currentImgs.some((c) => c.id === img.id)) {
          await tx.update(productImages).set(values).where(and(eq(productImages.id, img.id), eq(productImages.productId, id)));
        } else {
          await tx.insert(productImages).values({ productId: id, ...values });
        }
      }

      /* variants: diff by id; stock edits are applied as a delta against what the form loaded */
      const currentVars = await tx.select().from(productVariants).where(eq(productVariants.productId, id));
      const keepVarIds = new Set(input.variants.filter((v) => v.id).map((v) => v.id!));
      const dropVars = currentVars.filter((v) => !keepVarIds.has(v.id));
      if (dropVars.length) {
        await tx.delete(productVariants).where(inArray(productVariants.id, dropVars.map((v) => v.id)));
      }
      for (const [i, v] of input.variants.entries()) {
        const base = { colorName: v.colorName, colorHex: v.colorHex, sku: v.sku, isActive: v.isActive, sortOrder: i };
        const cur = v.id ? currentVars.find((c) => c.id === v.id) : undefined;
        if (cur) {
          const delta = v.baseStock == null ? null : v.stock - v.baseStock;
          const stock = delta == null ? v.stock : Math.max(0, cur.stock + delta);
          await tx.update(productVariants).set({ ...base, stock }).where(eq(productVariants.id, cur.id));
        } else {
          await tx.insert(productVariants).values({ productId: id, ...base, stock: v.stock });
        }
      }
      await audit(admin, 'product.update', 'product', id, { name: input.name }, tx);
    });
  } catch (e) {
    return mapDbError(e);
  }
  if (removedPublicIds.length) runAfter(() => destroyImages(removedPublicIds));
  bustCatalog();
  return (await getAdminProduct(id))!;
}

/** Hard-deletes unless the product appears on past orders, in which case it is archived instead. */
export async function deleteProduct(id: string, admin: AdminIdentity): Promise<{ archived: boolean }> {
  const result = await db.transaction(async (tx) => {
    const [p] = await tx.select({ id: products.id }).from(products).where(eq(products.id, id)).for('update').limit(1);
    if (!p) throw notFound('Product not found');
    const [ordered] = await tx.select({ one: sql`1` }).from(orderItems).where(eq(orderItems.productId, id)).limit(1);
    if (ordered) {
      await tx.update(products).set({ status: 'archived', featured: false, updatedAt: new Date() }).where(eq(products.id, id));
      await audit(admin, 'product.archive', 'product', id, { reason: 'has orders' }, tx);
      return { archived: true, publicIds: [] as string[] };
    }
    const imgs = await tx.select({ publicId: productImages.publicId }).from(productImages).where(eq(productImages.productId, id));
    await tx.delete(products).where(eq(products.id, id));
    await audit(admin, 'product.delete', 'product', id, undefined, tx);
    return { archived: false, publicIds: imgs.map((i) => i.publicId).filter((p): p is string => !!p) };
  });
  if (result.publicIds.length) runAfter(() => destroyImages(result.publicIds));
  bustCatalog();
  return { archived: result.archived };
}

export async function bulkProducts(ids: string[], action: 'activate' | 'draft' | 'archive' | 'delete', admin: AdminIdentity) {
  if (action === 'delete') {
    let deleted = 0;
    let archived = 0;
    for (const id of ids) {
      try {
        const r = await deleteProduct(id, admin);
        r.archived ? archived++ : deleted++;
      } catch (e) {
        if (!(e instanceof ApiError && e.status === 404)) throw e;
      }
    }
    return { deleted, archived };
  }
  const status = action === 'activate' ? 'active' : action === 'archive' ? 'archived' : 'draft';
  if (status === 'active') {
    // Don't publish products that have nothing to sell.
    const sellable = await db
      .select({ id: products.id })
      .from(products)
      .where(
        and(
          inArray(products.id, ids),
          exists(
            db
              .select({ one: sql`1` })
              .from(productVariants)
              .where(and(eq(productVariants.productId, products.id), eq(productVariants.isActive, true)))
          )
        )
      );
    const ok = sellable.map((s) => s.id);
    if (ok.length) await db.update(products).set({ status, updatedAt: new Date() }).where(inArray(products.id, ok));
    await audit(admin, 'product.bulk.activate', 'product', null, { ids: ok });
    bustCatalog();
    return { updated: ok.length, skipped: ids.length - ok.length };
  }
  const res = await db
    .update(products)
    .set({ status, updatedAt: new Date(), ...(status === 'archived' ? { featured: false } : {}) })
    .where(inArray(products.id, ids))
    .returning({ id: products.id });
  await audit(admin, `product.bulk.${action}`, 'product', null, { ids });
  bustCatalog();
  return { updated: res.length, skipped: ids.length - res.length };
}

/* ───────────────────────────── categories ───────────────────────────── */

export async function listAdminCategories() {
  return db
    .select({
      id: categories.id,
      slug: categories.slug,
      name: categories.name,
      description: categories.description,
      imageUrl: categories.imageUrl,
      imagePublicId: categories.imagePublicId,
      sortOrder: categories.sortOrder,
      isActive: categories.isActive,
      productCount: sql<number>`(select count(*) from ${products} p where p.category_id = ${col(categories.id)})::int`,
    })
    .from(categories)
    .orderBy(asc(categories.sortOrder), asc(categories.name));
}

function assertCategoryImage(input: CategoryInput) {
  if (input.imageUrl) assertImages([{ url: input.imageUrl, publicId: input.imagePublicId }]);
}

export async function createCategory(input: CategoryInput, admin: AdminIdentity) {
  assertCategoryImage(input);
  try {
    const [row] = await db.transaction(async (tx) => {
      const slug = input.slug ?? (await uniqueSlug(tx, categories, slugify(input.name)));
      const r = await tx
        .insert(categories)
        .values({
          slug,
          name: input.name,
          description: input.description,
          imageUrl: input.imageUrl || null,
          imagePublicId: input.imageUrl ? (input.imagePublicId ?? null) : null,
          sortOrder: input.sortOrder,
          isActive: input.isActive,
        })
        .returning();
      await audit(admin, 'category.create', 'category', r[0].id, { name: input.name }, tx);
      return r;
    });
    bustCatalog();
    return row;
  } catch (e) {
    return mapDbError(e);
  }
}

export async function updateCategory(id: string, input: CategoryInput, admin: AdminIdentity) {
  assertCategoryImage(input);
  let oldPublicId: string | null = null;
  try {
    const row = await db.transaction(async (tx) => {
      const [cur] = await tx.select().from(categories).where(eq(categories.id, id)).for('update').limit(1);
      if (!cur) throw notFound('Category not found');
      const newPublic = input.imageUrl ? (input.imagePublicId ?? null) : null;
      if (cur.imagePublicId && cur.imagePublicId !== newPublic) oldPublicId = cur.imagePublicId;
      const [r] = await tx
        .update(categories)
        .set({
          slug: input.slug ?? cur.slug,
          name: input.name,
          description: input.description,
          imageUrl: input.imageUrl || null,
          imagePublicId: newPublic,
          sortOrder: input.sortOrder,
          isActive: input.isActive,
          updatedAt: new Date(),
        })
        .where(eq(categories.id, id))
        .returning();
      await audit(admin, 'category.update', 'category', id, { name: input.name }, tx);
      return r;
    });
    if (oldPublicId) runAfter(() => destroyImages([oldPublicId!]));
    bustCatalog();
    return row;
  } catch (e) {
    return mapDbError(e);
  }
}

export async function deleteCategory(id: string, admin: AdminIdentity) {
  const result = await db.transaction(async (tx) => {
    const [cur] = await tx.select().from(categories).where(eq(categories.id, id)).for('update').limit(1);
    if (!cur) throw notFound('Category not found');
    const [{ n }] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(products)
      .where(eq(products.categoryId, id));
    if (n > 0) throw conflict(`This category still has ${n} product${n === 1 ? '' : 's'}. Move or delete them first.`);
    await tx.delete(categories).where(eq(categories.id, id));
    await audit(admin, 'category.delete', 'category', id, { name: cur.name }, tx);
    return cur.imagePublicId;
  });
  if (result) runAfter(() => destroyImages([result]));
  bustCatalog();
}
