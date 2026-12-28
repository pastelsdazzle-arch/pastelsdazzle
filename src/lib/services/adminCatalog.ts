import 'server-only';
import { type Db, lockRow, prisma, Prisma, transaction } from '@/lib/db';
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

async function uniqueSlug(conn: Db, kind: 'product' | 'category', base: string, excludeId?: string) {
  const root = base || 'item';
  const where = { slug: { startsWith: root }, ...(excludeId ? { id: { not: excludeId } } : {}) };
  const rows =
    kind === 'product'
      ? await conn.product.findMany({ where, select: { slug: true } })
      : await conn.category.findMany({ where, select: { slug: true } });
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
  if (isUniqueViolation(e, 'product_variants_sku_uq', 'sku')) throw conflict('One of the product codes is already used by another bag. Please change it.');
  if (isUniqueViolation(e, 'products_slug_uq', 'categories_slug_uq', 'slug')) {
    throw conflict('That slug is already used by another product or category');
  }
  throw e;
}

/* ───────────────────────────── products ───────────────────────────── */

const totalStockSql = Prisma.sql`COALESCE((SELECT SUM(v.stock) FROM product_variants v WHERE v.product_id = p.id AND v.is_active), 0)::int`;

export interface ProductListQuery {
  page?: number;
  perPage?: number;
  q?: string;
  categoryId?: string;
  status?: 'draft' | 'active' | 'archived';
  stock?: 'low' | 'out';
  sort?: 'newest' | 'name' | 'price-asc' | 'price-desc';
}

export interface AdminProductRow {
  id: string;
  slug: string;
  name: string;
  price: number;
  compareAtPrice: number;
  weightGrams: number;
  status: string;
  featured: boolean;
  createdAt: Date;
  categoryName: string | null;
  stock: number;
  variantCount: number;
  image: string | null;
}

const PRODUCT_ORDER: Record<NonNullable<ProductListQuery['sort']>, string> = {
  newest: 'p.created_at DESC',
  name: 'p.name ASC',
  'price-asc': 'p.price ASC',
  'price-desc': 'p.price DESC',
};

export async function listAdminProducts(query: ProductListQuery) {
  const { page, perPage, offset } = pageParams(query.page, query.perPage, 100);
  const conds: Prisma.Sql[] = [];
  if (query.q) {
    const like = `%${escapeLike(query.q)}%`;
    conds.push(
      Prisma.sql`(p.name ILIKE ${like} OR p.slug ILIKE ${like} OR EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id AND v.sku ILIKE ${like}))`
    );
  }
  if (query.categoryId) conds.push(Prisma.sql`p.category_id = ${query.categoryId}::uuid`);
  if (query.status) conds.push(Prisma.sql`p.status = ${query.status}`);
  if (query.stock === 'out') conds.push(Prisma.sql`${totalStockSql} = 0`);
  // Any colour on sale that is low or sold out, the same rule as "Running low" on the home page.
  if (query.stock === 'low') {
    conds.push(
      Prisma.sql`EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id AND v.is_active AND v.stock <= ${config.lowStockThreshold})`
    );
  }
  const where = conds.length ? Prisma.sql`WHERE ${Prisma.join(conds, ' AND ')}` : Prisma.empty;
  const order = Prisma.raw(PRODUCT_ORDER[query.sort ?? 'newest'] ?? PRODUCT_ORDER.newest);

  const [rows, [{ count }]] = await Promise.all([
    prisma.$queryRaw<AdminProductRow[]>`
      SELECT p.id, p.slug, p.name, p.price, p.compare_at_price AS "compareAtPrice", p.weight_grams AS "weightGrams", p.status, p.featured,
             p.created_at AS "createdAt", c.name AS "categoryName", ${totalStockSql} AS stock,
             (SELECT COUNT(*) FROM product_variants v WHERE v.product_id = p.id)::int AS "variantCount",
             (SELECT i.url FROM product_images i WHERE i.product_id = p.id ORDER BY i.is_primary DESC, i.sort_order ASC LIMIT 1) AS image
      FROM products p LEFT JOIN categories c ON c.id = p.category_id
      ${where}
      ORDER BY ${order}, p.id ASC
      LIMIT ${perPage} OFFSET ${offset}`,
    prisma.$queryRaw<{ count: number }[]>`SELECT COUNT(*)::int AS count FROM products p ${where}`,
  ]);
  return { rows, total: count, page, perPage, pages: Math.max(1, Math.ceil(count / perPage)) };
}

export async function getAdminProduct(id: string) {
  return prisma.product.findUnique({
    where: { id },
    include: { images: { orderBy: { sortOrder: 'asc' } }, variants: { orderBy: { sortOrder: 'asc' } } },
  });
}

async function assertCategory(conn: Db, categoryId: string | null) {
  if (!categoryId) return;
  const c = await conn.category.findUnique({ where: { id: categoryId }, select: { id: true } });
  if (!c) throw new ApiError(422, 'Category does not exist', 'invalid_category');
}

function productFields(input: ProductInput) {
  return {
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
    weightGrams: input.weightGrams,
    careInstructions: input.careInstructions,
    highlights: input.highlights,
    rating: input.rating,
    reviewCount: input.reviewCount,
    featured: input.featured,
    status: input.status,
  };
}

/** variantIds: the saved colours, in the order of the form. */
const imageFields = (img: ProductInput['images'][number], i: number, name: string, variantIds: string[]) => ({
  url: img.url,
  publicId: img.publicId ?? null,
  alt: img.alt || name,
  isPrimary: i === 0,
  sortOrder: i,
  width: img.width ?? null,
  height: img.height ?? null,
  variantId: img.variantIndex == null ? null : (variantIds[img.variantIndex] ?? null),
});

export async function createProduct(input: ProductInput, admin: AdminIdentity) {
  assertImages(input.images);
  try {
    const id = await transaction(async (tx) => {
      await assertCategory(tx, input.categoryId);
      const slug = input.slug ?? (await uniqueSlug(tx, 'product', slugify(input.name)));
      const p = await tx.product.create({
        data: {
          slug,
          ...productFields(input),
          variants: {
            create: input.variants.map((v, i) => ({
              colorName: v.colorName,
              colorHex: v.colorHex,
              sku: v.sku,
              stock: v.stock,
              isActive: v.isActive,
              sortOrder: i,
            })),
          },
        },
        select: { id: true, variants: { select: { id: true }, orderBy: { sortOrder: 'asc' } } },
      });
      const variantIds = p.variants.map((v) => v.id);
      await tx.productImage.createMany({ data: input.images.map((img, i) => ({ productId: p.id, ...imageFields(img, i, input.name, variantIds) })) });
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
    await transaction(async (tx) => {
      if (!(await lockRow(tx, 'products', id))) throw notFound('Product not found');
      const existing = await tx.product.findUniqueOrThrow({ where: { id }, select: { slug: true } });
      await assertCategory(tx, input.categoryId);

      await tx.product.update({
        where: { id },
        data: { slug: input.slug ?? existing.slug, ...productFields(input), updatedAt: new Date() },
      });

      /* variants: diff by id; stock edits are applied as a delta against what the form loaded */
      const currentVars = await tx.productVariant.findMany({ where: { productId: id } });
      const keepVarIds = new Set(input.variants.filter((v) => v.id).map((v) => v.id!));
      const dropVars = currentVars.filter((v) => !keepVarIds.has(v.id));
      if (dropVars.length) {
        await tx.productVariant.deleteMany({ where: { id: { in: dropVars.map((v) => v.id) } } });
      }
      const variantIds: string[] = [];
      for (const [i, v] of input.variants.entries()) {
        const base = { colorName: v.colorName, colorHex: v.colorHex, sku: v.sku, isActive: v.isActive, sortOrder: i };
        const cur = v.id ? currentVars.find((c) => c.id === v.id) : undefined;
        if (cur) {
          const delta = v.baseStock == null ? null : v.stock - v.baseStock;
          const stock = delta == null ? v.stock : Math.max(0, cur.stock + delta);
          await tx.productVariant.update({ where: { id: cur.id }, data: { ...base, stock } });
          variantIds.push(cur.id);
        } else {
          const added = await tx.productVariant.create({ data: { productId: id, ...base, stock: v.stock }, select: { id: true } });
          variantIds.push(added.id);
        }
      }

      /* images: diff by id; after the colours, because a photo can belong to one */
      const currentImgs = await tx.productImage.findMany({ where: { productId: id } });
      const keepImgIds = new Set(input.images.filter((i) => i.id).map((i) => i.id!));
      const dropImgs = currentImgs.filter((i) => !keepImgIds.has(i.id));
      if (dropImgs.length) {
        await tx.productImage.deleteMany({ where: { id: { in: dropImgs.map((i) => i.id) } } });
        removedPublicIds.push(...dropImgs.map((i) => i.publicId).filter((p): p is string => !!p));
      }
      for (const [i, img] of input.images.entries()) {
        const values = imageFields(img, i, input.name, variantIds);
        const cur = img.id ? currentImgs.find((c) => c.id === img.id) : undefined;
        if (cur) {
          const changed = (Object.keys(values) as (keyof typeof values)[]).some((k) => cur[k] !== values[k]);
          if (changed) await tx.productImage.update({ where: { id: cur.id }, data: values });
        } else {
          await tx.productImage.create({ data: { productId: id, ...values } });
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
  const result = await transaction(async (tx) => {
    if (!(await lockRow(tx, 'products', id))) throw notFound('Product not found');
    const ordered = await tx.orderItem.findFirst({ where: { productId: id }, select: { id: true } });
    if (ordered) {
      await tx.product.update({ where: { id }, data: { status: 'archived', featured: false, updatedAt: new Date() } });
      await audit(admin, 'product.archive', 'product', id, { reason: 'has orders' }, tx);
      return { archived: true, publicIds: [] as string[] };
    }
    const imgs = await tx.productImage.findMany({ where: { productId: id }, select: { publicId: true } });
    await tx.product.delete({ where: { id } });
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
        if (r.archived) archived++;
        else deleted++;
      } catch (e) {
        if (!(e instanceof ApiError && e.status === 404)) throw e;
      }
    }
    return { deleted, archived };
  }
  const status = action === 'activate' ? 'active' : action === 'archive' ? 'archived' : 'draft';
  if (status === 'active') {
    // Don't publish products that have nothing to sell.
    const sellable = await prisma.product.findMany({
      where: { id: { in: ids }, variants: { some: { isActive: true } } },
      select: { id: true },
    });
    const ok = sellable.map((s) => s.id);
    if (ok.length) await prisma.product.updateMany({ where: { id: { in: ok } }, data: { status, updatedAt: new Date() } });
    await audit(admin, 'product.bulk.activate', 'product', null, { ids: ok });
    bustCatalog();
    return { updated: ok.length, skipped: ids.length - ok.length };
  }
  const res = await prisma.product.updateMany({
    where: { id: { in: ids } },
    data: { status, updatedAt: new Date(), ...(status === 'archived' ? { featured: false } : {}) },
  });
  await audit(admin, `product.bulk.${action}`, 'product', null, { ids });
  bustCatalog();
  return { updated: res.count, skipped: ids.length - res.count };
}

/* ───────────────────────────── categories ───────────────────────────── */

export async function listAdminCategories() {
  const rows = await prisma.category.findMany({
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    include: { _count: { select: { products: true } } },
  });
  return rows.map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    description: c.description,
    imageUrl: c.imageUrl,
    imagePublicId: c.imagePublicId,
    sortOrder: c.sortOrder,
    isActive: c.isActive,
    productCount: c._count.products,
  }));
}

function assertCategoryImage(input: CategoryInput) {
  if (input.imageUrl) assertImages([{ url: input.imageUrl, publicId: input.imagePublicId }]);
}

export async function createCategory(input: CategoryInput, admin: AdminIdentity) {
  assertCategoryImage(input);
  try {
    const row = await transaction(async (tx) => {
      const slug = input.slug ?? (await uniqueSlug(tx, 'category', slugify(input.name)));
      const r = await tx.category.create({
        data: {
          slug,
          name: input.name,
          description: input.description,
          imageUrl: input.imageUrl || null,
          imagePublicId: input.imageUrl ? (input.imagePublicId ?? null) : null,
          sortOrder: input.sortOrder,
          isActive: input.isActive,
        },
      });
      await audit(admin, 'category.create', 'category', r.id, { name: input.name }, tx);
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
    const row = await transaction(async (tx) => {
      if (!(await lockRow(tx, 'categories', id))) throw notFound('Category not found');
      const cur = await tx.category.findUniqueOrThrow({ where: { id } });
      const newPublic = input.imageUrl ? (input.imagePublicId ?? null) : null;
      if (cur.imagePublicId && cur.imagePublicId !== newPublic) oldPublicId = cur.imagePublicId;
      const r = await tx.category.update({
        where: { id },
        data: {
          slug: input.slug ?? cur.slug,
          name: input.name,
          description: input.description,
          imageUrl: input.imageUrl || null,
          imagePublicId: newPublic,
          sortOrder: input.sortOrder,
          isActive: input.isActive,
          updatedAt: new Date(),
        },
      });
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
  const result = await transaction(async (tx) => {
    if (!(await lockRow(tx, 'categories', id))) throw notFound('Category not found');
    const cur = await tx.category.findUniqueOrThrow({ where: { id } });
    const n = await tx.product.count({ where: { categoryId: id } });
    if (n > 0) throw conflict(`This category still has ${n} product${n === 1 ? '' : 's'}. Move or delete them first.`);
    await tx.category.delete({ where: { id } });
    await audit(admin, 'category.delete', 'category', id, { name: cur.name }, tx);
    return cur.imagePublicId;
  });
  if (result) runAfter(() => destroyImages([result]));
  bustCatalog();
}
