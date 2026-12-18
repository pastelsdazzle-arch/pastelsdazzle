'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { api } from './ui';

const LINKS = [
  ['/admin', 'Dashboard'],
  ['/admin/orders', 'Orders'],
  ['/admin/products', 'Products'],
  ['/admin/categories', 'Categories'],
  ['/admin/customers', 'Customers'],
  ['/admin/coupons', 'Coupons'],
  ['/admin/testimonials', 'Testimonials'],
  ['/admin/reels', 'Reels'],
  ['/admin/account', 'Account'],
] as const;

export function AdminNav({ name, email }: { name: string; email: string }) {
  const path = usePathname();
  return (
    <nav className="adm-side" aria-label="Admin">
      <div className="adm-brand">Pastels Dazzle</div>
      {LINKS.map(([href, label]) => (
        <Link key={href} href={href} className={(href === '/admin' ? path === href : path.startsWith(href)) ? 'on' : ''}>
          {label}
        </Link>
      ))}
      <div className="sp" />
      <div style={{ padding: '6px 12px', fontSize: 12, color: '#b9a79d' }}>
        {name}
        <br />
        {email}
      </div>
      <a
        href="/admin/login"
        onClick={async (e) => {
          e.preventDefault();
          await api('/api/admin/auth/logout', { method: 'POST', body: {} }).catch(() => {});
          window.location.href = '/admin/login';
        }}
      >
        Sign out
      </a>
    </nav>
  );
}
