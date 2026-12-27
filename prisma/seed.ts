import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/lib/auth/password';
import { BAG_CATEGORIES, BAG_FIXTURES } from '../src/lib/fixtures/bags';

/**
 * Idempotent seed (`npm run db:seed`).
 *  - Always: creates the admin from ADMIN_EMAIL / ADMIN_PASSWORD (or resets it with --reset-admin).
 *  - Only with --demo: adds the demo catalogue, reels and testimonials (never on a live shop).
 * Existing rows are left untouched, so re-running never overwrites edits made in the admin panel.
 * Fixture prices are whole rupees ×100 ("cents") and are stored as paise (×100).
 */
const prisma = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in .env');
  if (password.length < 10) throw new Error('ADMIN_PASSWORD must be at least 10 characters');

  const admin = await prisma.adminUser.findUnique({ where: { email }, select: { id: true } });
  if (!admin) {
    await prisma.adminUser.create({ data: { email, name: 'Store Admin', passwordHash: await hashPassword(password), role: 'owner' } });
    console.log(`Created admin ${email}`);
  } else if (process.argv.includes('--reset-admin')) {
    // Also bump the token version so every existing session is signed out.
    await prisma.adminUser.update({
      where: { id: admin.id },
      data: { passwordHash: await hashPassword(password), tokenVersion: { increment: 1 } },
    });
    console.log(`Reset password for ${email}`);
  } else {
    console.log(`Admin ${email} already exists (use --reset-admin to reset the password)`);
  }

  if (!process.argv.includes('--demo')) return;

  const catIds = new Map<string, string>();
  for (const [i, c] of BAG_CATEGORIES.filter((c) => c.slug !== 'all').entries()) {
    const row = await prisma.category.upsert({
      where: { slug: c.slug },
      create: { slug: c.slug, name: c.label, sortOrder: i },
      update: {},
      select: { id: true },
    });
    catIds.set(c.slug, row.id);
  }

  let created = 0;
  for (const f of BAG_FIXTURES) {
    if (await prisma.product.findUnique({ where: { slug: f.slug }, select: { id: true } })) continue;
    await prisma.product.create({
      data: {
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
        weightGrams: f.weightGrams,
        careInstructions: f.careInstructions,
        highlights: f.highlights,
        rating: f.rating,
        reviewCount: f.reviewCount,
        featured: f.featured,
        status: 'active',
        images: { create: f.images.map((img, i) => ({ url: img.url, alt: img.alt, isPrimary: img.isPrimary, sortOrder: i })) },
        variants: {
          create: f.variants.map((v, i) => ({ colorName: v.colorName, colorHex: v.colorHex, sku: v.sku, stock: v.stock, sortOrder: i })),
        },
      },
    });
    created++;
  }

  if (!(await prisma.testimonial.count())) {
    await prisma.testimonial.createMany({
      data: [
        { name: 'Ananya Sharma', location: 'Mumbai', productName: 'Aurelia Structured Tote', imageUrl: '/images/banner-embellished-1.jpg', sortOrder: 0,
          quote: 'The beadwork and pastel peach finish are even more luminous in person. Every pearl and crystal feels securely hand-stitched.' },
        { name: 'Claire Moreau', location: 'Paris', productName: 'Lumière Pleated Clutch', imageUrl: '/images/banner-embellished-2.jpg', sortOrder: 1,
          quote: 'I carried my embellished evening clutch to three weddings this season—the champagne gold threadwork catches every light.' },
        { name: 'Meera Kapoor', location: 'New Delhi', productName: 'Paloma Woven Baguette', imageUrl: '/images/banner-embellished-3.jpg', sortOrder: 2,
          quote: 'Arrived in a keepsake box with a soft cotton dust bag. Truly heirloom-level craftsmanship and effortless to style.' },
      ],
    });
    console.log('Seeded 3 testimonials');
  }
  if (!(await prisma.reel.count())) {
    const slugs = BAG_FIXTURES.map((f) => f.slug);
    const prod = async (i: number) => (await prisma.product.findUnique({ where: { slug: slugs[i] ?? '' }, select: { id: true } }))?.id ?? null;
    await prisma.reel.createMany({
      data: [
        { title: 'What Fits Inside the Aurelia Tote', handle: '@pastelsdazzle', durationLabel: '0:18', viewsLabel: '24.8K', posterUrl: '/images/bag-tote-peach.jpg', productId: await prod(0), sortOrder: 0 },
        { title: 'Styling Rose Clay for Golden Hour', handle: '@atelier.edit', durationLabel: '0:15', viewsLabel: '18.2K', posterUrl: '/images/bag-crossbody-clay.jpg', productId: await prod(1), sortOrder: 1 },
        { title: 'Hand-Braided Apricot Nappa Close-Up', handle: '@pastelsdazzle', durationLabel: '0:22', viewsLabel: '31.5K', posterUrl: '/images/bag-baguette-apricot.jpg', productId: await prod(5), sortOrder: 2 },
        { title: 'Packing Light with the Sienna Weekender', handle: '@travel.in.pastels', durationLabel: '0:24', viewsLabel: '15.9K', posterUrl: '/images/bag-weekender-sand.jpg', productId: await prod(6), sortOrder: 3 },
      ],
    });
    console.log('Seeded 4 reels');
  }

  console.log(`Demo catalogue: ${created} product(s) created, ${BAG_FIXTURES.length - created} already existed.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
