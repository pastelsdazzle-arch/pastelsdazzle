import type { ReactNode } from 'react';
import { business, isPlaceholder, MAIL_URL, PHONE_URL, WHATSAPP_URL } from '@/lib/business';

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
      <h1 className="text-center font-display text-3xl font-normal uppercase leading-tight tracking-[0.06em] text-espresso sm:text-4xl">
        {title}
      </h1>
      <div
        className={[
          'mt-9 text-base leading-7 text-cocoa sm:mt-12',
          '[&_h2]:mt-10 [&_h2]:mb-3 [&_h2]:font-display [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:uppercase [&_h2]:tracking-[0.05em] [&_h2]:text-espresso',
          '[&_p]:mb-4 [&_ul]:mb-4 [&_ul]:list-disc [&_ul]:pl-5 [&_li]:mb-1.5',
          '[&_a]:text-terracotta [&_a]:underline [&_a]:underline-offset-2 [&_strong]:text-espresso',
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

/** Registered name, address and GSTIN. Shows only what has been filled in in src/lib/business.ts. */
export function RegisteredDetails({ heading }: { heading: string }) {
  const lines = [business.legalName, business.address, isPlaceholder(business.gstin) ? '' : `GSTIN: ${business.gstin}`].filter(
    (l) => l && !isPlaceholder(l)
  );
  if (lines.length === 0) return null;
  return (
    <>
      <h2>{heading}</h2>
      <p className="whitespace-pre-line">{lines.join('\n')}</p>
    </>
  );
}
