import type { Metadata } from 'next';
import { BrandIcon } from '@/components/BrandIcons';
import { Prose } from '@/components/legal/Prose';
import { business, CUSTOM_ORDER_DAYS, WHATSAPP_URL } from '@/lib/business';

export const metadata: Metadata = {
  title: 'Customisation — Pastels Dazzle',
  description: 'Have a party bag made in any colour to match your outfit. Message Pastels Dazzle on WhatsApp or Instagram.',
  alternates: { canonical: '/customisation' },
};

const CHANNELS = [
  { name: 'whatsapp', label: 'Message on WhatsApp', href: WHATSAPP_URL },
  { name: 'instagram', label: 'Message on Instagram', href: business.instagram },
] as const;

export default function CustomisationPage() {
  return (
    <Prose
      title="Customisation"
      intro={
        <p>
          We offer bespoke customisation in any colour to effortlessly match your party bag with your outfit and personal needs.
        </p>
      }
    >
      <h2>How to request a custom piece</h2>
      <p>
        To request a custom piece, please connect with us personally on WhatsApp or Instagram with your preferred colour or outfit
        details.
      </p>
      <div className="my-7 grid gap-4 sm:grid-cols-2">
        {CHANNELS.map((c) => (
          <a
            key={c.name}
            href={c.href}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-3 rounded-xl border border-line bg-cream p-5 font-semibold !text-espresso !no-underline transition-colors hover:border-terracotta"
          >
            <BrandIcon name={c.name} size={22} />
            {c.label}
          </a>
        ))}
      </div>

      <h2>How long it takes</h2>
      <p>
        As each customised bag is crafted specially for you, it takes <strong>{CUSTOM_ORDER_DAYS} days</strong> to complete. We
        kindly ask for your patience while we create your perfect piece.
      </p>
    </Prose>
  );
}
