import type { ReactNode } from 'react';
import { business, isPlaceholder } from '@/lib/business';

/** Readable long-form typography for policy pages (Tailwind only, no plugin). */
export function Prose({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <article className="rounded-2xl border border-line bg-cream px-6 py-8 shadow-[0_12px_36px_-10px_rgba(35,25,23,0.06)] sm:px-10 sm:py-10">
      <h1 className="font-display text-3xl font-normal leading-tight text-espresso sm:text-4xl">{title}</h1>
      <p className="mt-2 text-xs uppercase tracking-[0.14em] text-muted">Last updated: {business.lastUpdated}</p>
      {intro ? <div className="mt-6 text-[0.95rem] leading-7 text-cocoa">{intro}</div> : null}
      <div
        className={[
          'mt-6 text-[0.95rem] leading-7 text-cocoa',
          '[&_h2]:mt-9 [&_h2]:mb-3 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-normal [&_h2]:text-espresso',
          '[&_h3]:mt-5 [&_h3]:mb-2 [&_h3]:font-semibold [&_h3]:text-espresso',
          '[&_p]:mb-4 [&_ul]:mb-4 [&_ul]:list-disc [&_ul]:pl-5 [&_li]:mb-1.5 [&_ol]:mb-4 [&_ol]:list-decimal [&_ol]:pl-5',
          '[&_a]:text-terracotta [&_a]:underline [&_a]:underline-offset-2 [&_strong]:text-espresso',
        ].join(' ')}
      >
        {children}
      </div>
    </article>
  );
}

/**
 * Renders a business detail. Values still in [square brackets] are highlighted so the client can
 * spot everything that needs filling in.
 */
export function Fill({ children }: { children: string }) {
  if (!isPlaceholder(children)) return <>{children}</>;
  return (
    <mark className="rounded bg-amber-100 px-1 text-amber-900" title="Placeholder — replace in src/lib/business.ts">
      {children}
    </mark>
  );
}
