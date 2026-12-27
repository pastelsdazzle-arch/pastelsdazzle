import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { Prose } from '@/components/legal/Prose';
import { business, CUSTOM_ORDER_DAYS, MAIL_URL, PHONE_URL, SHIPPING_TIMES, WHATSAPP_URL } from '@/lib/business';
import { formatPrice } from '@/lib/format';
import { listProducts } from '@/lib/services/catalogService';

export const metadata: Metadata = {
  title: 'FAQs — Pastels Dazzle',
  description: 'Answers about delivery, custom and bulk orders, materials, returns and contacting Pastels Dazzle.',
  alternates: { canonical: '/faqs' },
};

/** The starting price follows the catalogue; admin edits refresh it at once through the catalogue cache tag. */
export const revalidate = 3600;

const WhatsApp = () => (
  <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
    WhatsApp
  </a>
);

export default async function FaqsPage() {
  const products = await listProducts().catch(() => []);
  const startingPrice = products.length ? Math.min(...products.map((p) => p.priceCents)) : null;

  const faqs: { q: string; a: ReactNode }[] = [
    {
      q: 'How long does it take for the order to get delivered?',
      a: (
        <>
          Orders are usually dispatched in {SHIPPING_TIMES.processing} business days, depending on the product. After dispatch,
          delivery takes {SHIPPING_TIMES.standard} business days for most locations and {SHIPPING_TIMES.metro} business days for
          metro cities. See our <Link href="/shipping-policy">Shipping Policy</Link>.
        </>
      ),
    },
    {
      q: 'Do you have a store?',
      a: (
        <>
          We are an online business and do not have a physical store to visit. For anything you would like to see or ask before
          ordering, message us on <WhatsApp />.
        </>
      ),
    },
    {
      q: 'How do I contact customer support?',
      a: (
        <>
          Message us on <WhatsApp />, call <a href={PHONE_URL}>{business.phone}</a> or email{' '}
          <a href={MAIL_URL}>{business.email}</a>. We usually reply within 24–48 hours.
        </>
      ),
    },
    {
      q: 'How do I track my order?',
      a: (
        <>
          Add your email at checkout and we will email you the courier name and tracking number once your order ships. If you did
          not add an email, send us your order number on <WhatsApp /> and we will share the details.
        </>
      ),
    },
    {
      q: 'How long do customised orders take to be delivered?',
      a: `Each customised bag is crafted specially for you and takes ${CUSTOM_ORDER_DAYS} days to complete, plus delivery time. Please contact us well ahead of your event.`,
    },
    {
      q: 'What makes your bags unique?',
      a: 'They are handcrafted festive and wedding bags that bring together traditional craftsmanship and current fashion. Because the detailing is done by hand, no two pieces are exactly alike.',
    },
    {
      q: 'Can these bags be used for other occasions besides weddings?',
      a: 'Absolutely! Our bags and slings are versatile and can be used for festive occasions like Diwali and Raksha Bandhan, or as thoughtful gifts for birthdays and anniversaries. They add an elegant touch to any event or celebration. Some of them are available as single pieces, and some have a minimum order (MOQ) as low as 5 pieces, making them perfect for smaller occasions too.',
    },
    {
      q: 'What materials are used in your products?',
      a: 'Materials differ from one design to another. You will find the material, dimensions and care instructions on each product page.',
    },
    {
      q: 'Do you offer customisation?',
      a: (
        <>
          Yes. We can make your bag in any colour to match your outfit. Send us your preferred colour or outfit details on{' '}
          <WhatsApp /> or{' '}
          <a href={business.instagram} target="_blank" rel="noopener noreferrer">
            Instagram
          </a>
          . See <Link href="/customisation">Customisation</Link>.
        </>
      ),
    },
    {
      q: 'Do you offer customisation options for wedding favours?',
      a: 'Yes, we offer customisation for bulk orders, especially for weddings and special events. You can select different colours, patterns or personalised elements to make the gifts truly unique for your guests.',
    },
    {
      q: 'Do you take bulk orders?',
      a: (
        <>
          Yes. Please <Link href="/contact">contact us</Link> in advance so we can plan your order in time.
        </>
      ),
    },
    {
      q: 'Do you deal in resale and wholesale?',
      a: (
        <>
          Absolutely! We are always excited to collaborate with resellers and wholesalers. To learn more about our minimum order
          (MOQ) and partnership options, simply connect with our team on <WhatsApp /> or{' '}
          <a href={PHONE_URL}>give us a call</a>.
        </>
      ),
    },
    { q: 'Do you ship across India?', a: 'We deliver pan-India. Shipping timelines may vary based on your location.' },
    {
      q: 'Do you ship internationally?',
      a: (
        <>
          Yes. Please get in touch with us on <WhatsApp /> to place international single or bulk orders.
        </>
      ),
    },
    {
      q: 'What are the shipping charges?',
      a: (
        <>
          Shipping charges depend on the quantity you order and the region the bag is to be delivered to. The exact charge is shown
          at checkout before you pay. See our <Link href="/shipping-policy">Shipping Policy</Link>.
        </>
      ),
    },
    {
      q: 'Do you have COD?',
      a: (
        <>
          Sorry, we do not have a COD option at the moment. All our products are thoroughly checked by our dispatch team before
          shipping. You can also see our reviews on our{' '}
          <a href={business.instagram} target="_blank" rel="noopener noreferrer">
            Instagram page
          </a>
          .
        </>
      ),
    },
    {
      q: 'Can I return or exchange a product?',
      a: (
        <>
          For hygiene reasons we do not accept returns or exchanges after delivery. If your order arrives damaged, defective or
          incorrect, contact us within 48 hours. See our <Link href="/refund-policy">Refund Policy</Link>.
        </>
      ),
    },
    ...(startingPrice === null
      ? []
      : [
          {
            q: 'What is your starting price?',
            a: (
              <>
                Our bags currently start from {formatPrice(startingPrice)}. Browse <Link href="/#collection">all bags</Link> for
                current prices.
              </>
            ),
          },
        ]),
  ];

  return (
    <Prose title="FAQs">
      <div className="border-t border-line">
        {faqs.map((f) => (
          <details key={f.q} className="group border-b border-line">
            <summary className="flex cursor-pointer list-none items-center gap-4 py-5 font-display text-lg leading-snug text-espresso [&::-webkit-details-marker]:hidden">
              <span className="grid size-9 shrink-0 place-items-center rounded-full border border-line bg-cream text-terracotta">
                <ChevronDown size={18} className="transition-transform group-open:rotate-180" />
              </span>
              {f.q}
            </summary>
            <p className="pl-[3.25rem]">{f.a}</p>
          </details>
        ))}
      </div>
      <p className="mt-9 text-center">
        Still have a question? <Link href="/contact">Contact us</Link>.
      </p>
    </Prose>
  );
}
