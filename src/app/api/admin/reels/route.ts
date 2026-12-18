import { adminApi } from '@/lib/api';
import { json, readJson } from '@/lib/http';
import { createReel, listAdminReels } from '@/lib/services/content';
import { reelInput } from '@/lib/validators/marketing';

export const GET = adminApi(async () => json({ reels: await listAdminReels() }));

export const POST = adminApi(async (req, { admin }) => {
  const input = await readJson(req, reelInput);
  return json({ reel: await createReel(input, admin) }, { status: 201 });
});
