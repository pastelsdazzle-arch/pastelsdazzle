import { adminApi } from '@/lib/api';
import { json, parseQuery } from '@/lib/http';
import { listAdminCustomers } from '@/lib/services/adminCustomers';
import { customerListQuery } from '@/lib/validators/orders';

export const GET = adminApi(async (req) => json(await listAdminCustomers(parseQuery(req, customerListQuery))));
