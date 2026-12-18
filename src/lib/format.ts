import { publicConfig } from '@/lib/public-config';

/** Client-safe formatting helpers (no server imports). Amounts are minor units. */
export function formatPrice(minor: number): string {
  return new Intl.NumberFormat(publicConfig.locale, {
    style: 'currency',
    currency: publicConfig.currency,
    maximumFractionDigits: minor % 100 === 0 ? 0 : 2,
  }).format(minor / 100);
}

export function getDiscountPercent(price: number, compareAt: number): number {
  if (!compareAt || compareAt <= price) return 0;
  return Math.round(((compareAt - price) / compareAt) * 100);
}
