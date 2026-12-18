import { adminApi } from '@/lib/api';
import { parseQuery } from '@/lib/http';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { exportAdminCustomers } from '@/lib/services/adminCustomers';
import { toCsv } from '@/lib/utils';
import { customerListQuery } from '@/lib/validators/orders';

export const GET = adminApi(async (req, { admin }) => {
  await enforceRateLimit(`export:${admin.id}`, 10, 10 * 60);
  const rows = await exportAdminCustomers(parseQuery(req, customerListQuery));
  const csv = toCsv(
    ['Name', 'Email', 'Phone', 'Orders', 'Total spent', 'Blocked', 'Joined', 'Last order'],
    rows.map((c) => [c.name, c.email, c.phone, c.ordersCount, c.totalSpent / 100, c.isBlocked ? 'yes' : 'no', c.createdAt, c.lastOrderAt])
  );
  return new Response(csv, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="customers-${new Date().toISOString().slice(0, 10)}.csv"`,
      'cache-control': 'no-store',
    },
  });
});
