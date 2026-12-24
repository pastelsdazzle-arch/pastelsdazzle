'use client';

import Link from 'next/link';
import { type FormEvent, useState } from 'react';
import { Loader2, Mail } from 'lucide-react';
import { BrandIcon } from '@/components/BrandIcons';
import { useCart } from '@/components/CartProvider';
import { business, INFO_LINKS, POLICY_LINKS, WHATSAPP_URL } from '@/lib/business';
import { ORDER_TRACKING_ENABLED } from '@/lib/public-config';
import { storeApi } from '@/lib/storefront';

const SOCIAL = [
  { name: 'instagram', label: 'Instagram', href: business.instagram },
  { name: 'facebook', label: 'Facebook', href: business.facebook },
  { name: 'youtube', label: 'YouTube', href: business.youtube },
  { name: 'whatsapp', label: 'WhatsApp', href: WHATSAPP_URL },
] as const;

function SignUp() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (state === 'busy') return;
    setState('busy');
    setError('');
    try {
      await storeApi('/api/newsletter', { method: 'POST', body: JSON.stringify({ email }) });
      setState('done');
    } catch (err) {
      setError((err as Error).message);
      setState('idle');
    }
  };

  if (state === 'done') {
    return (
      <p className="footer-signup-done" role="status">
        Thank you. You&apos;re on the list for new collections and offers.
      </p>
    );
  }
  return (
    <form className="footer-signup" onSubmit={submit}>
      <div className="footer-signup-row">
        <input
          type="email"
          name="email"
          autoComplete="email"
          placeholder="Enter your email"
          aria-label="Email address for new collections and offers"
          aria-describedby="footer-signup-note"
          required
          maxLength={254}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <button type="submit" aria-label="Sign up" disabled={state === 'busy'}>
          {state === 'busy' ? <Loader2 size={24} className="spin" /> : <Mail size={26} strokeWidth={1.6} />}
        </button>
      </div>
      <p id="footer-signup-note" className={error ? 'is-error' : undefined} role={error ? 'alert' : undefined}>
        {error || 'Be the first to hear about new collections and offers.'}
      </p>
    </form>
  );
}

/** Footer shared by the home, product and information pages. */
export function SiteFooter() {
  const { openTrackOrder } = useCart();
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <SignUp />

        <ul className="footer-social">
          {SOCIAL.map((s) => (
            <li key={s.name}>
              <a href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label}>
                <BrandIcon name={s.name} />
              </a>
            </li>
          ))}
        </ul>

        <nav className="footer-links" aria-label="Information">
          {INFO_LINKS.map((l) => (
            <Link key={l.href} href={l.href}>
              {l.label}
            </Link>
          ))}
          {ORDER_TRACKING_ENABLED && (
            <button type="button" onClick={openTrackOrder}>
              Track Your Order
            </button>
          )}
        </nav>

        <nav className="footer-links" aria-label="Policies">
          {POLICY_LINKS.map((l) => (
            <Link key={l.href} href={l.href}>
              {l.label}
            </Link>
          ))}
        </nav>

        <p className="footer-copyright">
          © <span suppressHydrationWarning>{new Date().getFullYear()}</span> {business.brand}. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
