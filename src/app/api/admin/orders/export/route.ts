import { adminApi } from '@/lib/api';
import { formatOrderNumber, toCsv } from '@/lib/utils';
import { parseQuery } from '@/lib/http';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { exportAdminOrders } from '@/lib/services/adminOrders';
import { orderListQuery } from '@/lib/validators/orders';

export const GET = adminApi(async (req, { admin }) => {
  await enforceRateLimit(`export:${admin.id}`, 10, 10 * 60);
  const rows = await exportAdminOrders(parseQuery(req, orderListQuery));
  const csv = toCsv(
    ['Order', 'Date', 'Customer', 'Email', 'Phone', 'Status', 'Payment', 'Method', 'Items', 'Subtotal', 'Shipping', 'Total', 'City', 'State', 'Pincode', 'Tracking'],
    rows.map((r) => [
      formatOrderNumber(r.number), r.createdAt, r.customerName, r.email, r.phone, r.status, r.paymentStatus, r.paymentMethod,
      r.itemCount, r.subtotal / 100, r.shippingFee / 100, r.total / 100, r.address.city, r.address.state, r.address.pincode, r.tracking,
    ])
  );
  return new Response(csv, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="orders-${new Date().toISOString().slice(0, 10)}.csv"`,
      'cache-control': 'no-store',
    },
  });
});
