import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Prose } from '@/components/legal/Prose';
import { business } from '@/lib/business';

export const metadata: Metadata = {
  title: 'About Us — Pastels Dazzle',
  description: 'Pastels Dazzle brings you handcrafted festive and wedding bags for celebrations, gifting and giveaways.',
  alternates: { canonical: '/about' },
};

export default function AboutPage() {
  return (
    <Prose
      title="About Us"
      intro={
        <>
          <div className="relative mb-9 aspect-[16/10] overflow-hidden rounded-2xl">
            <Image
              src="/images/banner-embellished-2.jpg"
              alt="Handcrafted festive and wedding bags by Pastels Dazzle"
              fill
              preload
              sizes="(max-width: 768px) 100vw, 720px"
              style={{ objectFit: 'cover' }}
            />
          </div>
          <p>
            At {business.brand}, we bring you handcrafted festive and wedding bags that blend timeless craftsmanship with the
            latest fashion trends. Each design is chosen to add elegance, charm and a little glamour to your celebrations.
          </p>
        </>
      }
    >
      <h2>What we do</h2>
      <p>
        Whether you are gifting someone you love, choosing wedding giveaways for your guests, or looking for the bag that
        completes your party look, you will find it here under one roof.
      </p>

      <h2>How we work</h2>
      <ul>
        <li>
          <strong>Handcrafted detailing:</strong> small variations in colour, texture and finish are part of what makes each piece
          its own.
        </li>
        <li>
          <strong>Checked before it leaves us:</strong> every order is inspected and packed securely.
        </li>
        <li>
          <strong>Online, across India:</strong> order from anywhere in the country and talk to us directly on WhatsApp.
        </li>
      </ul>

      <h2>Weddings and bulk gifting</h2>
      <p>
        Planning favours or gifts for a larger celebration? <Link href="/contact">Get in touch</Link> early with your date and
        quantity, and we will help you choose.
      </p>

      <h2>Follow along</h2>
      <p>
        See our latest pieces on{' '}
        <a href={business.instagram} target="_blank" rel="noopener noreferrer">
          Instagram
        </a>
        ,{' '}
        <a href={business.facebook} target="_blank" rel="noopener noreferrer">
          Facebook
        </a>{' '}
        and{' '}
        <a href={business.youtube} target="_blank" rel="noopener noreferrer">
          YouTube
        </a>
        .
      </p>
      <p className="mt-8 text-center">
        <Link href="/#collection" className="btn-primary !text-cream !no-underline">
          Shop the Collection
        </Link>
      </p>
    </Prose>
  );
}
