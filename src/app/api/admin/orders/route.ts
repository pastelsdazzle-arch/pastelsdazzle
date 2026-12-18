import { adminApi } from '@/lib/api';
import { json, parseQuery } from '@/lib/http';
import { listAdminOrders } from '@/lib/services/adminOrders';
import { orderListQuery } from '@/lib/validators/orders';

export const GET = adminApi(async (req) => json(await listAdminOrders(parseQuery(req, orderListQuery))));
