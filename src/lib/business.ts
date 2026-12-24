/**
 * Business details shown in the footer and on the policy, FAQ, about and contact pages.
 *
 * ⚠️ Values in [square brackets] are still to be supplied by the client. They are left off the pages until
 * they are filled in here. Razorpay checks the legal name and address when activating the account.
 */
export const business = {
  brand: 'Pastels Dazzle',
  email: 'pastelsdazzle@gmail.com',
  phone: '+91 80818 63202',
  whatsapp: '+91 80818 63202',
  instagram: 'https://www.instagram.com/pastels_dazzle',
  facebook: 'https://www.facebook.com/share/1DJkp6ejmB/',
  youtube: 'https://www.youtube.com/@pastelsanddazzle',
  legalName: '[Registered business name, e.g. Pastels Dazzle Private Limited]',
  /** Registered/operating address as it appears on GST / bank records. */
  address: '[Shop / building, street, area, city, state – PIN code], India',
  gstin: '[GSTIN, e.g. 27ABCDE1234F1Z5]',
  /** Courts named in the Terms of Service. */
  jurisdiction: '[City], [State]',
  /** Grievance officer (required under the Consumer Protection (E-Commerce) Rules, 2020). */
  grievanceOfficer: '[Name of grievance officer]',
  lastUpdated: '24 December 2026',
} as const;

/** True for values the client still has to supply. */
export const isPlaceholder = (v: string) => v.includes('[');

const digits = (v: string) => v.replace(/\D/g, '');
export const MAIL_URL = `mailto:${business.email}`;
export const PHONE_URL = `tel:+${digits(business.phone)}`;
export const WHATSAPP_URL = `https://wa.me/${digits(business.whatsapp)}`;

/** Business-day ranges quoted on the product, shipping and FAQ pages. Delivery counts from dispatch. */
export const SHIPPING_TIMES = { processing: '2–10', standard: '5–7', metro: '3–5', remote: '7–10' } as const;

export const INFO_LINKS = [
  { href: '/about', label: 'About Us' },
  { href: '/contact', label: 'Contact Us' },
  { href: '/faqs', label: 'FAQs' },
] as const;

export const POLICY_LINKS = [
  { href: '/privacy-policy', label: 'Privacy Policy' },
  { href: '/refund-policy', label: 'Refund Policy' },
  { href: '/shipping-policy', label: 'Shipping Policy' },
  { href: '/terms-and-conditions', label: 'Terms of Service' },
] as const;
