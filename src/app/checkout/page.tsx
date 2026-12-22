import type { Metadata } from 'next';
import { CheckoutClient } from '@/components/CheckoutClient';
import { razorpayConfigured } from '@/lib/config';

export const metadata: Metadata = {
  title: 'Checkout — Pastels Dazzle',
  robots: { index: false, follow: false },
};

export default function CheckoutPage() {
  return <CheckoutClient paymentsReady={razorpayConfigured()} />;
}
