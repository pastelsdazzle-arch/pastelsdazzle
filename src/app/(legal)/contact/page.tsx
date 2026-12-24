import type { Metadata } from 'next';
import Link from 'next/link';
import { Mail, Phone } from 'lucide-react';
import { BrandIcon } from '@/components/BrandIcons';
import { Prose, RegisteredDetails } from '@/components/legal/Prose';
import { business, MAIL_URL, PHONE_URL, WHATSAPP_URL } from '@/lib/business';

export const metadata: Metadata = {
  title: 'Contact Us — Pastels Dazzle',
  description: 'Contact Pastels Dazzle by WhatsApp, phone or email for orders, bulk gifting and questions.',
  alternates: { canonical: '/contact' },
};

const CHANNELS = [
  { label: 'WhatsApp', value: business.whatsapp, href: WHATSAPP_URL, icon: <BrandIcon name="whatsapp" size={22} /> },
  { label: 'Call', value: business.phone, href: PHONE_URL, icon: <Phone size={22} /> },
  { label: 'Email', value: business.email, href: MAIL_URL, icon: <Mail size={22} /> },
  { label: 'Instagram', value: '@pastels_dazzle', href: business.instagram, icon: <BrandIcon name="instagram" size={22} /> },
];

export default function ContactPage() {
  return (
    <Prose
      title="Contact Us"
      intro={
        <p className="text-center">
          Questions about a bag, help with an order, or a bulk or wedding gifting enquiry: we would love to hear from you.
        </p>
      }
    >
      <div className="my-9 grid gap-4 sm:grid-cols-2">
        {CHANNELS.map((c) => (
          <a
            key={c.label}
            href={c.href}
            {...(c.href.startsWith('https:') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            className="flex items-center gap-4 rounded-xl border border-line bg-cream p-5 !no-underline transition-colors hover:border-terracotta"
          >
            {c.icon}
            <span className="min-w-0">
              <span className="block text-sm text-cocoa">{c.label}</span>
              <span className="block break-words font-semibold text-espresso">{c.value}</span>
            </span>
          </a>
        ))}
      </div>

      <h2>When you will hear back</h2>
      <p>We usually reply within 24–48 hours. WhatsApp is the quickest way to reach us.</p>

      <h2>Help with an order</h2>
      <p>
        Please include your order number (for example PD-1001). If something arrived damaged, contact us within 48 hours of
        delivery with photos and your unboxing video, as explained in our <Link href="/refund-policy">Refund Policy</Link>.
      </p>

      <h2>Quick answers</h2>
      <p>
        Delivery times, custom orders, bulk gifting and more are covered in our <Link href="/faqs">FAQs</Link>.
      </p>

      <RegisteredDetails heading="Registered address" />
    </Prose>
  );
}
