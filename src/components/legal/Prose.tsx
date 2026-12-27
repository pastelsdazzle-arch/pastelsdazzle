import type { ReactNode } from 'react';
import { business, MAIL_URL, PHONE_URL, WHATSAPP_URL } from '@/lib/business';

/** Page title plus readable long-form typography for the information pages (Tailwind only, no plugin). */
export function Prose({
  title,
  intro,
  updated = false,
  children,
}: {
  title: string;
  intro?: ReactNode;
  /** Shows the "last updated" date (policies). */
  updated?: boolean;
  children: ReactNode;
}) {
  return (
    <article>
      <h1 className="text-center font-display text-3xl font-light leading-tight text-espresso after:mx-auto after:mt-4 after:block after:h-px after:w-14 after:bg-terracotta after:content-[''] sm:text-4xl">
        {title}
      </h1>
      <div
        className={[
          'mt-9 text-base leading-7 text-cocoa sm:mt-12',
          '[&_h2]:mt-10 [&_h2]:mb-3 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-normal [&_h2]:leading-snug [&_h2]:text-terracotta',
          '[&_p]:mb-4 [&_ul]:mb-4 [&_ul]:list-disc [&_ul]:pl-5 [&_li]:mb-1.5',
          '[&_a]:text-terracotta [&_a]:underline [&_a]:underline-offset-2 [&_strong]:font-semibold [&_strong]:text-espresso',
        ].join(' ')}
      >
        {intro}
        {children}
        {updated && <p className="mt-10 text-sm text-muted">Last updated: {business.lastUpdated}</p>}
      </div>
    </article>
  );
}

/** Email, WhatsApp and phone, as used at the end of each policy. */
export function ContactLines() {
  return (
    <ul>
      <li>
        <strong>Email:</strong> <a href={MAIL_URL}>{business.email}</a>
      </li>
      <li>
        <strong>WhatsApp:</strong>{' '}
        <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
          {business.whatsapp}
        </a>
      </li>
      <li>
        <strong>Call:</strong> <a href={PHONE_URL}>{business.phone}</a>
      </li>
    </ul>
  );
}
