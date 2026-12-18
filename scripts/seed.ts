import { eq } from 'drizzle-orm';
import { closeDb, db } from '../src/db/client';
import { adminUsers, categories, productImages, productVariants, products, reels, testimonials } from '../src/db/schema';
import { hashPassword } from '../src/lib/auth/password';
import { BAG_CATEGORIES, BAG_FIXTURES } from '../src/lib/fixtures/bags';

/**
 * Idempotent seed: admin user (from ADMIN_EMAIL/ADMIN_PASSWORD) + the storefront's demo catalogue.
 * Existing rows are left untouched, so re-running never overwrites edits made in the admin panel.
 * Fixture prices were whole currency units ×100 ("cents"); they are seeded as INR rupees (×100 → paise).
 */
async function main() {
  const email = process.env.ADMIN_EMAIL?.toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD');

  const [admin] = await db.select({ id: adminUsers.id }).from(adminUsers).where(eq(adminUsers.email, email)).limit(1);
  if (!admin) {
    await db.insert(adminUsers).values({ email, name: 'Store Admin', passwordHash: await hashPassword(password), role: 'owner' });
    console.log(`Created admin ${email}`);
  } else if (process.argv.includes('--reset-admin')) {
    await db.update(adminUsers).set({ passwordHash: await hashPassword(password) }).where(eq(adminUsers.id, admin.id));
    console.log(`Reset password for ${email}`);
  } else {
    console.log(`Admin ${email} already exists (use --reset-admin to reset password)`);
  }

  if (process.argv.includes('--no-catalog')) return;

  const catIds = new Map<string, string>();
  for (const [i, c] of BAG_CATEGORIES.filter((c) => c.slug !== 'all').entries()) {
    const [row] = await db
      .insert(categories)
      .values({ slug: c.slug, name: c.label, sortOrder: i })
      .onConflictDoUpdate({ target: categories.slug, set: { slug: c.slug } })
      .returning({ id: categories.id });
    catIds.set(c.slug, row.id);
  }

  let created = 0;
  for (const f of BAG_FIXTURES) {
    const [exists] = await db.select({ id: products.id }).from(products).where(eq(products.slug, f.slug)).limit(1);
    if (exists) continue;
    await db.transaction(async (tx) => {
      const [p] = await tx
        .insert(products)
        .values({
          slug: f.slug,
          name: f.name,
          subtitle: f.subtitle,
          description: f.description,
          price: f.priceCents * 100,
          compareAtPrice: f.compareAtPriceCents * 100,
          badge: f.badge ?? null,
          categoryId: catIds.get(f.categorySlug) ?? null,
          material: f.material,
          dimensions: f.dimensions,
          weight: f.weight,
          careInstructions: f.careInstructions,
          highlights: f.highlights,
          rating: f.rating,
          reviewCount: f.reviewCount,
          featured: f.featured,
          status: 'active',
        })
        .returning({ id: products.id });
      await tx.insert(productImages).values(
        f.images.map((img, i) => ({ productId: p.id, url: img.url, alt: img.alt, isPrimary: img.isPrimary, sortOrder: i }))
      );
      await tx.insert(productVariants).values(
        f.variants.map((v, i) => ({ productId: p.id, colorName: v.colorName, colorHex: v.colorHex, sku: v.sku, stock: v.stock, sortOrder: i }))
      );
    });
    created++;
  }
  // Starter marketing content (only when the tables are empty, so admin edits are never overwritten).
  const [anyT] = await db.select({ id: testimonials.id }).from(testimonials).limit(1);
  if (!anyT) {
    await db.insert(testimonials).values([
      { name: 'Ananya Sharma', location: 'Mumbai', productName: 'Aurelia Structured Tote', imageUrl: '/images/banner-embellished-1.jpg', sortOrder: 0,
        quote: 'The beadwork and pastel peach finish are even more luminous in person. Every pearl and crystal feels securely hand-stitched.' },
      { name: 'Claire Moreau', location: 'Paris', productName: 'Lumière Pleated Clutch', imageUrl: '/images/banner-embellished-2.jpg', sortOrder: 1,
        quote: 'I carried my embellished evening clutch to three weddings this season—the champagne gold threadwork catches every light.' },
      { name: 'Meera Kapoor', location: 'New Delhi', productName: 'Paloma Woven Baguette', imageUrl: '/images/banner-embellished-3.jpg', sortOrder: 2,
        quote: 'Arrived in a keepsake box with a soft cotton dust bag. Truly heirloom-level craftsmanship and effortless to style.' },
    ]);
    console.log('Seeded 3 testimonials');
  }
  const [anyR] = await db.select({ id: reels.id }).from(reels).limit(1);
  if (!anyR) {
    const slugs = BAG_FIXTURES.map((f) => f.slug);
    const prod = async (i: number) =>
      (await db.select({ id: products.id }).from(products).where(eq(products.slug, slugs[i] ?? ''))).at(0)?.id ?? null;
    await db.insert(reels).values([
      { title: 'What Fits Inside the Aurelia Tote', handle: '@pastelsdazzle', durationLabel: '0:18', viewsLabel: '24.8K', posterUrl: '/images/bag-tote-peach.jpg', productId: await prod(0), sortOrder: 0 },
      { title: 'Styling Rose Clay for Golden Hour', handle: '@atelier.edit', durationLabel: '0:15', viewsLabel: '18.2K', posterUrl: '/images/bag-crossbody-clay.jpg', productId: await prod(1), sortOrder: 1 },
      { title: 'Hand-Braided Apricot Nappa Close-Up', handle: '@pastelsdazzle', durationLabel: '0:22', viewsLabel: '31.5K', posterUrl: '/images/bag-baguette-apricot.jpg', productId: await prod(5), sortOrder: 2 },
      { title: 'Packing Light with the Sienna Weekender', handle: '@travel.in.pastels', durationLabel: '0:24', viewsLabel: '15.9K', posterUrl: '/images/bag-weekender-sand.jpg', productId: await prod(6), sortOrder: 3 },
    ]);
    console.log('Seeded 4 reels');
  }

  console.log(`Seed complete: ${created} product(s) created, ${BAG_FIXTURES.length - created} already existed.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
