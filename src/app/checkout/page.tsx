import type { Metadata } from 'next';
import { CheckoutClient } from '@/components/CheckoutClient';
import { razorpayConfigured } from '@/lib/config';
import { listProducts } from '@/lib/services/catalogService';

export const metadata: Metadata = {
  title: 'Checkout — Pastels Dazzle',
  robots: { index: false, follow: false },
};

export const revalidate = 3600;

export default async function CheckoutPage() {
  // Current prices and weights, because the bag saved on the shopper's device can be older.
  const products = await listProducts().catch(() => null);
  return <CheckoutClient paymentsReady={razorpayConfigured()} products={products} />;
}
