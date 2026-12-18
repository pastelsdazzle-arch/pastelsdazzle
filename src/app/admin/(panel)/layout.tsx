import type { Metadata } from 'next';
import '@/components/admin/admin.css';
import { AdminNav } from '@/components/admin/AdminNav';
import { ToastHost } from '@/components/admin/ui';
import { getPageAdmin } from '@/lib/auth/page-guard';

export const metadata: Metadata = { title: 'Admin — Pastels Dazzle', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await getPageAdmin();
  return (
    <div className="adm">
      <div className="adm-shell">
        <AdminNav name={admin.name} email={admin.email} />
        <main className="adm-main">{children}</main>
      </div>
      <ToastHost />
    </div>
  );
}
