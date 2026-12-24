import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';

/** Shared shell for the about, contact, FAQ and policy pages (static, served from the CDN). */
export default function InfoLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto min-h-[60vh] max-w-3xl px-6 py-10 font-body text-espresso sm:py-16">{children}</main>
      <SiteFooter />
    </>
  );
}
