import type { Metadata } from 'next';
import { OrderConfirmed } from '@/components/OrderConfirmed';

export const metadata: Metadata = {
  title: 'Your order — Pastels Dazzle',
  robots: { index: false, follow: false },
};

export default function OrderConfirmedPage() {
  return <OrderConfirmed />;
}
