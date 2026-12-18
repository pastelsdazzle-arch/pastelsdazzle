import { adminApi } from '@/lib/api';
import { json, parseId, readJson } from '@/lib/http';
import { deleteTestimonial, updateTestimonial } from '@/lib/services/content';
import { testimonialInput } from '@/lib/validators/marketing';

type P = { id: string };

export const PUT = adminApi<P>(async (req, { admin, params }) => {
  const input = await readJson(req, testimonialInput);
  return json({ testimonial: await updateTestimonial(parseId(params.id), input, admin) });
});

export const DELETE = adminApi<P>(async (_req, { admin, params }) => {
  await deleteTestimonial(parseId(params.id), admin);
  return json({ ok: true });
});
