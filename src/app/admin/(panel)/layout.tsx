import type { Metadata } from 'next';
import '@/components/admin/admin.css';
import { AdminNav } from '@/components/admin/AdminNav';
import { ConfirmHost, ToastHost } from '@/components/admin/ui';
import { getPageAdmin } from '@/lib/auth/page-guard';
import { countToShip } from '@/lib/services/adminOrders';

export const metadata: Metadata = { title: 'Admin — Pastels Dazzle', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await getPageAdmin();
  const toShip = await countToShip();
  return (
    <div className="adm">
      <div className="adm-shell">
        <AdminNav name={admin.name} email={admin.email} toShip={toShip} />
        <main className="adm-main">{children}</main>
      </div>
      <ConfirmHost />
      <ToastHost />
    </div>
  );
}
