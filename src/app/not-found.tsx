import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { WHATSAPP_URL } from '@/lib/business';

export const metadata: Metadata = { title: 'Page not found — Pastels Dazzle' };

/** Shown for any address that doesn't exist, including bags that are hidden or deleted. */
export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-6 py-16 text-center font-body text-cocoa">
        <p className="font-display text-7xl font-light leading-none text-terracotta sm:text-8xl">404</p>
        <h1 className="mt-6 font-display text-3xl font-light leading-tight text-espresso sm:text-4xl">We can&apos;t find that page</h1>
        <p className="mt-4 text-base leading-7">
          The link may be old, or the bag may no longer be available. Everything we have right now is in the shop.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/#collection" className="btn-primary">
            See all bags
          </Link>
          <Link href="/" className="btn-secondary">
            Go to the home page
          </Link>
        </div>
        <p className="mt-8 text-sm">
          Looking for something specific?{' '}
          <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="text-terracotta underline underline-offset-2">
            Ask us on WhatsApp
          </a>
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
