import { adminApi } from '@/lib/api';
import { json } from '@/lib/http';

export const GET = adminApi(async (_req, { admin }) => json({ admin }));
