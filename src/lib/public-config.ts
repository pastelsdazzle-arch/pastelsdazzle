/** Client-safe configuration (only NEXT_PUBLIC_* values; no secrets ever live here). */
const int = (v: string | undefined, d: number) => {
  const n = Number.parseInt(v ?? '', 10);
  return Number.isFinite(n) ? n : d;
};

/** Shows or hides "Track your order" across the shop. Set to true to bring it back. */
export const ORDER_TRACKING_ENABLED: boolean = false;

export const publicConfig = {
  currency: process.env.NEXT_PUBLIC_CURRENCY || 'INR',
  locale: process.env.NEXT_PUBLIC_LOCALE || 'en-IN',
  /** Flat shipping fee in minor units (paise). */
  shippingFee: int(process.env.NEXT_PUBLIC_SHIPPING_FEE, 9900),
  /** Orders at/above this subtotal ship free (minor units). */
  freeShippingThreshold: int(process.env.NEXT_PUBLIC_FREE_SHIPPING_THRESHOLD, 500000),
};
