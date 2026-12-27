import type { Metadata } from 'next';
import { business } from './business';
import { config } from './config';
import localImages from './local-images.json';
import { isSoldOut, primaryImage } from './storefront';
import type { Product } from './types/catalog';

/** How the shop appears on Google and when a link is shared on WhatsApp, Instagram or Facebook. */

export const DEFAULT_TITLE = `${business.brand} — Handcrafted Festive & Wedding Bags`;
export const DEFAULT_DESCRIPTION =
  'Shop handcrafted festive and wedding bags for celebrations, gifting and wedding giveaways. Custom colours on request, with delivery across India.';

/** Fields every page shares. Titles and descriptions are left out so that each page's own are used. */
export const SHARE_DEFAULTS = {
  type: 'website' as const,
  siteName: business.brand,
  locale: 'en_IN',
  images: [{ url: '/images/share.jpg', width: 1200, height: 630, alt: `${business.brand} handcrafted bags` }],
};

const absolute = (path: string) => new URL(path, config.siteUrl).toString();

/** A 1200×630 JPEG of a product photo with the whole bag in view (WhatsApp ignores large or unusual files). */
function shareImage(url: string): string {
  const marker = '/image/upload/';
  if (url.startsWith('https://res.cloudinary.com/') && url.includes(marker)) {
    return url.replace(marker, `${marker}f_jpg,q_auto,c_pad,b_rgb:fbf0e9,w_1200,h_630/`);
  }
  const name = /^\/images\/([\w-]+)\.jpg$/.exec(url)?.[1];
  return name && name in localImages ? `/images/r/${name}-share.jpg` : url;
}

/** Cuts at a word, at the length Google shows. */
function shorten(text: string, max = 155): string {
  const t = text.replace(/\s+/g, ' ').trim();
  return t.length <= max ? t : `${t.slice(0, max - 1).replace(/[\s,.;:—-]+\S*$/, '')}…`;
}

const summary = (p: Product) =>
  shorten(p.description || p.subtitle || `${p.name} from ${business.brand}. Order online with delivery across India.`);

export function productMetadata(p: Product): Metadata {
  const title = `${p.name} — ${business.brand}`;
  const description = summary(p);
  const url = `/products/${p.slug}`;
  const image = primaryImage(p);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      ...SHARE_DEFAULTS,
      title,
      description,
      url,
      images: [{ url: shareImage(image.url), width: 1200, height: 630, alt: image.alt || p.name }],
    },
  };
}

/** Price and stock for Google. Star ratings are left out on purpose: only reviews from real buyers may be sent. */
export function productJsonLd(p: Product) {
  const url = absolute(`/products/${p.slug}`);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Product',
        name: p.name,
        description: p.description || p.subtitle,
        image: (p.images.length ? p.images : [primaryImage(p)]).map((i) => absolute(i.url)),
        category: p.categoryName,
        ...(p.variants[0]?.sku ? { sku: p.variants[0].sku } : {}),
        brand: { '@type': 'Brand', name: business.brand },
        offers: {
          '@type': 'Offer',
          url,
          price: (p.priceCents / 100).toFixed(2),
          priceCurrency: config.currency,
          availability: `https://schema.org/${isSoldOut(p) ? 'OutOfStock' : 'InStock'}`,
          itemCondition: 'https://schema.org/NewCondition',
          seller: { '@type': 'Organization', name: business.brand },
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: absolute('/') },
          { '@type': 'ListItem', position: 2, name: p.name, item: url },
        ],
      },
    ],
  };
}

/** Who the shop is, for Google's name, logo and social links. */
export function shopJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'OnlineStore',
        name: business.brand,
        alternateName: 'Pastels And Dazzle',
        url: absolute('/'),
        logo: absolute('/images/logo-icon.png'),
        email: business.email,
        telephone: business.phone,
        sameAs: [business.instagram, business.facebook, business.youtube],
      },
      { '@type': 'WebSite', name: business.brand, alternateName: 'Pastels And Dazzle', url: absolute('/') },
    ],
  };
}
