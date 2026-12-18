import { adminApi } from '@/lib/api';
import { json } from '@/lib/http';
import { getDashboard } from '@/lib/services/dashboard';

export const GET = adminApi(async (req) => {
  const days = Number(new URL(req.url).searchParams.get('days') ?? 30);
  return json(await getDashboard(days));
});
