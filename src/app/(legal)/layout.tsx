import Link from 'next/link';
import { business, POLICY_LINKS } from '@/lib/business';

/** Shared shell for the policy and contact pages (static, served from the CDN). */
export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-peach-soft font-body text-espresso">
      <header className="border-b border-line bg-cream/90">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-4">
          <Link href="/" className="font-display text-2xl text-espresso no-underline">
            Pastels <span className="italic text-terracotta">Dazzle</span>
          </Link>
          <Link href="/" className="text-sm font-semibold text-terracotta no-underline hover:text-terracotta-dark">
            ← Back to shop
          </Link>
        </div>
      </header>

      <div className="mx-auto grid max-w-5xl gap-10 px-5 py-10 md:grid-cols-[200px_1fr] md:py-14">
        <nav aria-label="Policies" className="md:sticky md:top-8 md:self-start">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-muted">Help &amp; policies</p>
          <ul className="flex flex-wrap gap-x-4 gap-y-2 md:flex-col">
            {POLICY_LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="text-sm text-cocoa no-underline hover:text-terracotta">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <main className="min-w-0">{children}</main>
      </div>

      <footer className="border-t border-line bg-peach">
        <div className="mx-auto flex max-w-5xl flex-col gap-2 px-5 py-6 text-xs text-muted sm:flex-row sm:justify-between">
          <span>
            © {new Date().getFullYear()} {business.brand}. All rights reserved.
          </span>
          <span>Handcrafted festive &amp; wedding bags</span>
        </div>
      </footer>
    </div>
  );
}
