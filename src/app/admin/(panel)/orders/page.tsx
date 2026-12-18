import { OrdersList } from '@/components/admin/Orders';
export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string; paymentStatus?: string }> }) {
  const s = await searchParams;
  return <OrdersList initialStatus={s.status ?? ''} initialPayment={s.paymentStatus ?? ''} />;
}
