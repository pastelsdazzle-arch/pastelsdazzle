'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  Clapperboard, ExternalLink, FolderOpen, LayoutDashboard, LoaderCircle, LogOut, Menu, MessageSquareQuote, Package, ShoppingBag, TicketPercent, Users, X,
} from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';
import { api, ApiFail, toast } from './ui';

const GROUPS = [
  { title: '', links: [['/admin', 'Home', LayoutDashboard]] },
  { title: 'Sales', links: [['/admin/orders', 'Orders', Package], ['/admin/customers', 'Customers', Users], ['/admin/coupons', 'Coupons', TicketPercent]] },
  { title: 'Bags', links: [['/admin/products', 'Products', ShoppingBag], ['/admin/categories', 'Categories', FolderOpen]] },
  { title: 'Home page', links: [['/admin/reels', 'Reels', Clapperboard], ['/admin/testimonials', 'Testimonials', MessageSquareQuote]] },
] as const;

const Brand = () => (
  <Link href="/admin" className="adm-brand">
    <BrandLogo />
  </Link>
);

export function AdminNav({ name, email, toShip }: { name: string; email: string; toShip: number }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const signOut = async () => {
    setLeaving(true); // stays on until the sign-in page has loaded
    try {
      await api('/api/admin/auth/logout', { method: 'POST', body: {} });
      window.location.href = '/admin/login';
    } catch (e) {
      if (e instanceof ApiFail && e.status === 401) return; // already signed out: api() is opening the sign-in page
      setLeaving(false);
      toast('Could not sign you out. Please check your internet and try again.', 'err');
    }
  };
  const isOn = (href: string) => (href === '/admin' ? path === href : path.startsWith(href));

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open]);

  const link = (href: string, label: string, Icon: typeof Package) => (
    <Link key={href} href={href} className={`nav ${isOn(href) ? 'on' : ''}`} aria-current={isOn(href) ? 'page' : undefined} onClick={() => setOpen(false)}>
      <Icon size={18} /> {label}
      {href === '/admin/orders' && toShip > 0 && (
        <span className="count" title={`${toShip} to send`}>
          {toShip}
          <span className="adm-sr"> to send</span>
        </span>
      )}
    </Link>
  );

  return (
    <>
      <div className="adm-top">
        <button type="button" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)}>
          <Menu size={22} />
        </button>
        <Brand />
      </div>
      {open && <div className="adm-shade" onClick={() => setOpen(false)} />}
      <nav className={`adm-side ${open ? 'open' : ''}`} aria-label="Admin menu">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <Brand />
          {open && (
            <button type="button" className="adm-btn sm ico" aria-label="Close menu" onClick={() => setOpen(false)}>
              <X size={18} />
            </button>
          )}
        </div>
        {GROUPS.map((g) => (
          <div key={g.title || 'home'}>
            {g.title && <div className="grp">{g.title}</div>}
            {g.links.map(([href, label, Icon]) => link(href, label, Icon))}
          </div>
        ))}
        <div className="foot">
          <a className="nav" href="/" target="_blank" rel="noopener">
            <ExternalLink size={18} /> View shop
          </a>
          <button
            type="button"
            className="nav"
            disabled={leaving}
            aria-live="polite"
            onClick={signOut}
          >
            {leaving ? <LoaderCircle size={18} className="adm-spin" /> : <LogOut size={18} />} {leaving ? 'Signing out…' : 'Sign out'}
          </button>
          <div className="who">
            <span className="adm-ava" aria-hidden="true">{(name || email).slice(0, 1).toUpperCase()}</span>
            <div>
              <b>{name}</b>
              <span>{email}</span>
            </div>
          </div>
        </div>
      </nav>
    </>
  );
}
