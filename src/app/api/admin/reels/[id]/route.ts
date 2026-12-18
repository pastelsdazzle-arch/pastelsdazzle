import { adminApi } from '@/lib/api';
import { json, parseId, readJson } from '@/lib/http';
import { deleteReel, updateReel } from '@/lib/services/content';
import { reelInput } from '@/lib/validators/marketing';

type P = { id: string };

export const PUT = adminApi<P>(async (req, { admin, params }) => {
  const input = await readJson(req, reelInput);
  return json({ reel: await updateReel(parseId(params.id), input, admin) });
});

export const DELETE = adminApi<P>(async (_req, { admin, params }) => {
  await deleteReel(parseId(params.id), admin);
  return json({ ok: true });
});
