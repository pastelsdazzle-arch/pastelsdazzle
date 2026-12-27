import { publicConfig } from './public-config';

/** Central, typed access to configuration. Money is always stored in minor units (paise). */

const int = (v: string | undefined, d: number) => {
  const n = Number.parseInt(v ?? '', 10);
  return Number.isFinite(n) ? n : d;
};

/**
 * The shop's public address, used in Google's sitemap, link previews and emails. On Vercel it falls back to the
 * project's own live domain, so a missing or localhost setting never reaches customers.
 */
function resolveSiteUrl(): string {
  const set = (process.env.NEXT_PUBLIC_SITE_URL || '').replace(/\/+$/, '');
  const live = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (live && (!set || /\/\/(localhost|127\.0\.0\.1)(:|$)/.test(set))) return `https://${live}`;
  return set || 'http://localhost:3003';
}

export const config = {
  ...publicConfig,
  /** Unpaid online orders release their stock after this many minutes. */
  pendingOrderTtlMinutes: int(process.env.PENDING_ORDER_TTL_MINUTES, 30),
  lowStockThreshold: int(process.env.LOW_STOCK_THRESHOLD, 5),
  deliveryDaysMin: int(process.env.DELIVERY_DAYS_MIN, 5),
  deliveryDaysMax: int(process.env.DELIVERY_DAYS_MAX, 7),
  maxCartLines: 20,
  maxQtyPerLine: 10,
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
    folder: 'pastels-dazzle',
    maxBytes: 5 * 1024 * 1024,
    maxDimension: 1600,
  },
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || '',
    keySecret: process.env.RAZORPAY_KEY_SECRET || '',
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  },
  mail: {
    host: process.env.SMTP_HOST || 'smtp-relay.brevo.com',
    port: int(process.env.SMTP_PORT, 587),
    user: process.env.SMTP_USER || '',
    password: process.env.SMTP_PASSWORD || '',
    fromAddress: process.env.EMAIL_FROM_ADDRESS || '',
    fromName: process.env.EMAIL_FROM_NAME || 'Pastels Dazzle',
  },
  siteUrl: resolveSiteUrl(),
};

export const razorpayConfigured = () => !!(config.razorpay.keyId && config.razorpay.keySecret);
export const mailConfigured = () => !!(config.mail.user && config.mail.password && config.mail.fromAddress);
export const cloudinaryConfigured = () =>
  !!(config.cloudinary.cloudName && config.cloudinary.apiKey && config.cloudinary.apiSecret);
