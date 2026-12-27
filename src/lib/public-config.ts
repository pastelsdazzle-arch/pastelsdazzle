/** Client-safe configuration (only NEXT_PUBLIC_* values; no secrets ever live here). */
/** Shows or hides "Track your order" across the shop. Set to true to bring it back. */
export const ORDER_TRACKING_ENABLED: boolean = false;

export const publicConfig = {
  currency: process.env.NEXT_PUBLIC_CURRENCY || 'INR',
  locale: process.env.NEXT_PUBLIC_LOCALE || 'en-IN',
};
