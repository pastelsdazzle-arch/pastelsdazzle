import type { Metadata } from 'next';
import { Fraunces, Jost, Montserrat } from 'next/font/google';
import { CartProvider } from '@/components/CartProvider';
import './globals.css';

const fraunces = Fraunces({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  variable: '--font-serif',
  display: 'swap',
});

const montserrat = Montserrat({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

const jost = Jost({
  subsets: ['latin'],
  weight: ['300', '400', '500'],
  variable: '--font-gothic',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Pastels Dazzle — Sculpted Leather Handbags & Carryalls',
  description:
    'Contemporary Italian-crafted handbags, totes, crossbodies, and evening clutches in warm pastel peach.',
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
