import type { Metadata } from 'next';
import { Fraunces, Jost, Montserrat } from 'next/font/google';
import { CartProvider } from '@/components/CartProvider';
import { DEFAULT_DESCRIPTION, DEFAULT_TITLE, SHARE_DEFAULTS } from '@/lib/seo';
import { config } from '@/lib/config';
import './globals.css';

const fraunces = Fraunces({
  subsets: ['latin'],
  variable: '--font-serif',
  display: 'swap',
});

const montserrat = Montserrat({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const jost = Jost({
  subsets: ['latin'],
  variable: '--font-gothic',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(config.siteUrl),
  title: DEFAULT_TITLE,
  description: DEFAULT_DESCRIPTION,
  // Each page's own title and description are used in its link preview.
  openGraph: SHARE_DEFAULTS,
  twitter: { card: 'summary_large_image' },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${montserrat.variable} ${jost.variable}`}
    >
      <body>
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}
