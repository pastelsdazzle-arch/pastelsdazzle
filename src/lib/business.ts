/**
 * Business details shown on the policy and contact pages.
 *
 * ⚠️ Placeholder values are in [square brackets]. Replace them with the client's real details before
 * going live — Razorpay checks these pages (and the legal name / address) when activating the account.
 */
export const business = {
  brand: 'Pastels Dazzle',
  legalName: '[Registered business name, e.g. Pastels Dazzle Private Limited]',
  /** Registered/operating address as it appears on GST / bank records. */
  address: '[Shop / building, street, area, city, state – PIN code], India',
  city: '[City]',
  email: '[support@yourdomain.com]',
  phone: '[+91 98765 43210]',
  whatsapp: '[+91 98765 43210]',
  hours: 'Monday to Saturday, 10:00 am – 6:00 pm IST (closed on Sundays and public holidays)',
  gstin: '[GSTIN, e.g. 27ABCDE1234F1Z5]',
  instagram: 'https://www.instagram.com/[instagram-handle]',
  /** Courts named in the Terms & Conditions. */
  jurisdiction: '[City], [State]',
  /** Grievance officer (required under the Consumer Protection (E-Commerce) Rules, 2020). */
  grievanceOfficer: '[Name of grievance officer]',
  lastUpdated: '21 December 2026',
} as const;

/** True for values the client still has to replace. */
export const isPlaceholder = (v: string) => v.includes('[');

export const POLICY_LINKS = [
  { href: '/contact', label: 'Contact Us' },
  { href: '/shipping-policy', label: 'Shipping & Delivery' },
  { href: '/refund-policy', label: 'Cancellations & Refunds' },
  { href: '/privacy-policy', label: 'Privacy Policy' },
  { href: '/terms-and-conditions', label: 'Terms & Conditions' },
] as const;
