import { ProductsList } from '@/components/admin/Products';
export default async function Page({ searchParams }: { searchParams: Promise<{ stock?: string }> }) {
  const { stock } = await searchParams;
  return <ProductsList initialStock={stock === 'low' || stock === 'out' ? stock : ''} />;
}
