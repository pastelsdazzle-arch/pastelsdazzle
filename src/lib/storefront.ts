import type { Product, ProductImage, ProductVariant } from '@/lib/types/catalog';

/** Client-safe storefront helpers (no server imports). */

export const MAX_QTY_PER_LINE = 10;
export const PLACEHOLDER_IMAGE = '/images/hero-editorial.jpg';

export function primaryImage(product: Product): Pick<ProductImage, 'url' | 'alt'> {
  const img = product.images.find((i) => i.isPrimary) ?? product.images[0];
  return img ?? { url: PLACEHOLDER_IMAGE, alt: product.name };
}

/** Photos for one colour: its own first, then the ones shared by every colour. */
export function photosFor(product: Product, variantId?: string): Pick<ProductImage, 'url' | 'alt'>[] {
  const photos = [...product.images.filter((i) => variantId && i.variantId === variantId), ...product.images.filter((i) => !i.variantId)];
  return photos.length ? photos : [primaryImage(product)];
}

/** How many of this variant a shopper may hold in one cart line. */
export const maxQtyFor = (variant: ProductVariant) => Math.max(0, Math.min(MAX_QTY_PER_LINE, variant.stock));

export const isSoldOut = (product: Product) => !product.variants.some((v) => v.stock > 0);

/** First variant that can actually be bought (falls back to the first one). */
export const defaultVariant = (product: Product): ProductVariant | undefined =>
  product.variants.find((v) => v.stock > 0) ?? product.variants[0];

/** Lower-case, accent-free text, so "lumiere" finds "Lumière". */
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** "clutches" → "clutch", "totes" → "tote" */
const singular = (w: string) => (w.length > 3 ? w.replace(/(ch|sh|x|ss)es$/, '$1').replace(/([^s])s$/, '$1') : w);

/** Every typed word must match the name, category, colour, material or tagline; name matches come first. */
export function searchProducts(products: Product[], query: string): Product[] {
  const words = plain(query).split(/[^a-z0-9]+/).filter(Boolean).map(singular);
  if (words.length === 0) return [];
  const score = (p: Product) => {
    const name = plain(p.name);
    const rest = plain(
      ['bag', p.categoryName, p.subtitle, p.material, p.badge ?? '', ...p.variants.map((v) => v.colorName)].join(' ')
    );
    if (!words.every((w) => name.includes(w) || rest.includes(w))) return 0;
    return 1 + words.filter((w) => name.includes(w)).length;
  };
  return products
    .map((p) => ({ p, s: score(p) }))
    .filter((r) => r.s > 0)
    .sort((a, b) => b.s - a.s)
    .map((r) => r.p);
}

interface ApiErrorBody {
  error?: { code?: string; message?: string; details?: unknown };
}

export class StoreApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string
  ) {
    super(message);
  }
}

/** fetch() wrapper for the public JSON API: returns parsed JSON or throws a readable StoreApiError. */
export async function storeApi<T>(url: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      headers: { 'content-type': 'application/json', ...(init.headers ?? {}) },
    });
  } catch {
    throw new StoreApiError('Network error. Check your connection and try again.', 0);
  }
  const body = (await res.json().catch(() => ({}))) as T & ApiErrorBody;
  if (!res.ok) {
    const err = body?.error;
    let message = err?.message || 'Something went wrong. Please try again.';
    if (err?.code === 'validation_error' && Array.isArray(err.details) && err.details.length) {
      message = (err.details as { path?: string; message?: string }[])
        .map((d) => (d.path ? `${humanisePath(d.path)}: ${d.message}` : d.message))
        .join(' · ');
    }
    throw new StoreApiError(message, res.status, err?.code);
  }
  return body;
}

const PATH_LABELS: Record<string, string> = {
  'customer.name': 'Name',
  'customer.email': 'Email',
  'customer.phone': 'Phone',
  'shippingAddress.name': 'Name',
  'shippingAddress.phone': 'Phone',
  'shippingAddress.line1': 'Address',
  'shippingAddress.line2': 'Address line 2',
  'shippingAddress.city': 'City',
  'shippingAddress.state': 'State',
  'shippingAddress.pincode': 'Pincode',
  couponCode: 'Coupon',
  code: 'Coupon',
  email: 'Email',
  contact: 'Email or mobile',
  note: 'Note',
};

function humanisePath(path: string) {
  if (PATH_LABELS[path]) return PATH_LABELS[path];
  if (path.startsWith('items')) return 'Bag';
  return path;
}

/** Idempotency key for one checkout attempt (matches the server's /^[A-Za-z0-9_-]{16,100}$/). */
export function newIdempotencyKey() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}
