import type { Metadata } from 'next';
import { Fraunces, Montserrat, Questrial } from 'next/font/google';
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
  variable: '--font-sans',
  display: 'swap',
});

const questrial = Questrial({
  subsets: ['latin'],
  weight: '400',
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
      className={`${fraunces.variable} ${montserrat.variable} ${questrial.variable}`}
    >
      <body>
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}
