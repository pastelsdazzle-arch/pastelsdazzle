import type { Metadata } from 'next';
import { Fill, Prose } from '@/components/legal/Prose';
import { ORDER_TRACKING_ENABLED } from '@/lib/public-config';
import { business, isPlaceholder } from '@/lib/business';

export const metadata: Metadata = {
  title: 'Contact Us — Pastels Dazzle',
  description: 'Get in touch with Pastels Dazzle for orders, returns and enquiries.',
  alternates: { canonical: '/contact' },
};

const digits = (v: string) => v.replace(/[^\d+]/g, '');

function Card({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-peach-soft p-5">
      <p className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-muted">{label}</p>
      <div className="text-[0.95rem] text-espresso">{children}</div>
    </div>
  );
}

export default function ContactPage() {
  const ready = (v: string) => !isPlaceholder(v);
  return (
    <Prose
      title="Contact Us"
      intro={
        <p>
          We&apos;d love to hear from you — whether it&apos;s a question about a bag, help with an order, or a bulk / wedding
          gifting enquiry.
        </p>
      }
    >
      <div className="not-prose mb-8 grid gap-4 sm:grid-cols-2">
        <Card label="Email">
          {ready(business.email) ? <a href={`mailto:${business.email}`}>{business.email}</a> : <Fill>{business.email}</Fill>}
        </Card>
        <Card label="Phone">
          {ready(business.phone) ? <a href={`tel:${digits(business.phone)}`}>{business.phone}</a> : <Fill>{business.phone}</Fill>}
        </Card>
        <Card label="WhatsApp">
          {ready(business.whatsapp) ? (
            <a href={`https://wa.me/${digits(business.whatsapp).replace('+', '')}`} rel="noopener noreferrer" target="_blank">
              {business.whatsapp}
            </a>
          ) : (
            <Fill>{business.whatsapp}</Fill>
          )}
        </Card>
        <Card label="Instagram">
          {ready(business.instagram) ? (
            <a href={business.instagram} rel="noopener noreferrer" target="_blank">
              {business.instagram.replace(/^https:\/\/(www\.)?/, '')}
            </a>
          ) : (
            <Fill>{business.instagram}</Fill>
          )}
        </Card>
      </div>

      <h2>Business hours</h2>
      <p>{business.hours}. We reply to emails within one business day.</p>

      <h2>Registered address</h2>
      <p>
        <Fill>{business.legalName}</Fill>
        <br />
        <Fill>{business.address}</Fill>
        <br />
        GSTIN: <Fill>{business.gstin}</Fill>
      </p>

      <h2>Order help</h2>
      <p>
        Please include your order number (for example PD-1001) when you write to us.
        {ORDER_TRACKING_ENABLED && (
          <>
            {' '}
            You can check your order status any time with <strong>Track Your Order</strong> in the site footer.
          </>
        )}
      </p>
    </Prose>
  );
}
