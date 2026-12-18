import { adminApi } from '@/lib/api';
import { json, readJson } from '@/lib/http';
import { createTestimonial, listAdminTestimonials } from '@/lib/services/content';
import { testimonialInput } from '@/lib/validators/marketing';

export const GET = adminApi(async () => json({ testimonials: await listAdminTestimonials() }));

export const POST = adminApi(async (req, { admin }) => {
  const input = await readJson(req, testimonialInput);
  return json({ testimonial: await createTestimonial(input, admin) }, { status: 201 });
});
