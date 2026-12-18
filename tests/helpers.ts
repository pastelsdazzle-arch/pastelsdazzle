import { randomUUID } from 'node:crypto';
import { db } from '@/db/client';
import { adminUsers } from '@/db/schema';
import type { AdminIdentity } from '@/lib/auth/guard';
import { hashPassword } from '@/lib/auth/password';
import { createCategory, createProduct } from '@/lib/services/adminCatalog';
import type { CheckoutInput } from '@/lib/validators/orders';

export const uid = () => randomUUID().slice(0, 8).toUpperCase();

export async function makeAdmin(password = 'correct-horse-battery'): Promise<AdminIdentity & { password: string }> {
  const email = `admin-${uid().toLowerCase()}@test.dev`;
  const [u] = await db
    .insert(adminUsers)
    .values({ email, name: 'Test Admin', passwordHash: await hashPassword(password), role: 'owner' })
    .returning();
  return { id: u.id, email: u.email, name: u.name, role: u.role, password };
}

export async function makeProduct(admin: AdminIdentity, o: { stock?: number; price?: number; status?: 'active' | 'draft'; variants?: number } = {}) {
  const cat = await createCategory({ name: `Cat ${uid()}`, description: '', sortOrder: 0, isActive: true }, admin);
  const tag = uid();
  const p = await createProduct(
    {
      name: `Test Bag ${tag}`,
      subtitle: '',
      description: '',
      price: o.price ?? 150000,
      compareAtPrice: 0,
      categoryId: cat.id,
      material: '',
      dimensions: '',
      weight: '',
      careInstructions: [],
      highlights: [],
      rating: 0,
      reviewCount: 0,
      featured: false,
      status: o.status ?? 'active',
      images: [{ url: '/images/bag-tote-peach.jpg', alt: 'x' }],
      variants: Array.from({ length: o.variants ?? 1 }, (_, i) => ({
        colorName: `Colour ${i + 1}`,
        colorHex: '#AABBCC',
        sku: `T-${tag}-${i + 1}`,
        stock: o.stock ?? 10,
        isActive: true,
      })),
    },
    admin
  );
  return { product: p, category: cat, variant: p.variants[0]! };
}

export function checkout(variantId: string, quantity = 1, over: Partial<CheckoutInput> = {}): CheckoutInput {
  return {
    items: [{ variantId, quantity }],
    customer: { name: 'Asha Rao', email: `buyer-${uid().toLowerCase()}@test.dev`, phone: '9876543210' },
    shippingAddress: {
      name: 'Asha Rao',
      phone: '9876543210',
      line1: '12 MG Road',
      line2: '',
      city: 'Bengaluru',
      state: 'Karnataka',
      pincode: '560001',
      country: 'IN',
    },
    paymentMethod: 'cod',
    note: '',
    ...over,
  };
}

export const jsonReq = (url: string, init: RequestInit & { json?: unknown; cookie?: string } = {}) => {
  const headers = new Headers(init.headers);
  if (init.json !== undefined) headers.set('content-type', 'application/json');
  if (init.cookie) headers.set('cookie', init.cookie);
  headers.set('host', 'localhost:3003');
  if (init.method && init.method !== 'GET' && !headers.has('origin')) headers.set('origin', 'http://localhost:3003');
  return new Request(`http://localhost:3003${url}`, {
    ...init,
    headers,
    body: init.json !== undefined ? JSON.stringify(init.json) : init.body,
  });
};
