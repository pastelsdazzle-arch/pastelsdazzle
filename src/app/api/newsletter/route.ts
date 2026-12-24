import { z } from 'zod';
import { publicApi } from '@/lib/api';
import { business } from '@/lib/business';
import { ApiError, json, readJson } from '@/lib/http';
import { sendEmail } from '@/lib/integrations/mailer';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { email } from '@/lib/validators/common';

const input = z.object({ email });
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Footer sign-up: forwards the address to the shop's inbox. Nothing is sent to the address itself. */
export const POST = publicApi(
  async (req) => {
    const body = await readJson(req, input, 1024);
    // Order emails share the same daily sending allowance, so sign-ups may only ever use a small part of it.
    await enforceRateLimit('newsletter:all', 50, 24 * 60 * 60, {
      failOpen: false,
      store: 'db',
      message: 'We cannot take sign-ups right now. Please try again tomorrow.',
    });
    const sent = await sendEmail({
      to: { email: business.email, name: business.brand },
      replyTo: body.email,
      subject: 'New email sign-up from the website',
      html: `<p>Someone asked to hear about new collections and offers:</p><p><b>${esc(body.email)}</b></p>`,
    });
    if (!sent) throw new ApiError(503, 'We could not sign you up just now. Please try again later.', 'unavailable');
    return json({ ok: true }, { status: 201 });
  },
  { limit: { name: 'newsletter', max: 3, windowSec: 60 * 60, store: 'db', failOpen: false }, sameOrigin: true }
);
