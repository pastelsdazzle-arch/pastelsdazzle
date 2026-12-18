import { createHash, createHmac } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { closeDb } from '@/db/client';
import { signSession, verifySession, tokenFromRequest } from '@/lib/auth/session';
import { createUploadSignature, isAllowedImage, cloudinaryDeliveryUrl } from '@/lib/integrations/cloudinary';
import { verifyPaymentSignature, verifyWebhookSignature } from '@/lib/integrations/razorpay';
import { enforceRateLimit, rateLimit } from '@/lib/security/rate-limit';
import { assertSameOrigin } from '@/lib/security/request';
import { csvEscape, parseOrderNumber, slugify } from '@/lib/utils';
import { uid } from './helpers';

afterAll(closeDb);

describe('rate limiter', () => {
  it('allows up to max then blocks with retry-after', async () => {
    const key = `t:${uid()}`;
    for (let i = 1; i <= 3; i++) expect((await rateLimit(key, 3, 60)).ok).toBe(true);
    const r = await rateLimit(key, 3, 60);
    expect(r.ok).toBe(false);
    expect(r.retryAfter).toBeGreaterThan(0);
    await expect(enforceRateLimit(key, 3, 60)).rejects.toMatchObject({ status: 429 });
  });

  it('keeps separate counters per key and resets after the window', async () => {
    const a = `t:${uid()}`;
    expect((await rateLimit(a, 1, 1)).ok).toBe(true);
    expect((await rateLimit(a, 1, 1)).ok).toBe(false);
    expect((await rateLimit(`t:${uid()}`, 1, 60)).ok).toBe(true);
    await new Promise((r) => setTimeout(r, 1500));
    expect((await rateLimit(a, 1, 1)).ok).toBe(true);
  });

  it('is atomic under concurrency', async () => {
    const key = `t:${uid()}`;
    const results = await Promise.all(Array.from({ length: 8 }, () => rateLimit(key, 5, 60)));
    expect(results.filter((r) => r.ok)).toHaveLength(5);
  });
});

describe('session tokens', () => {
  it('round-trips and rejects tampering / garbage', async () => {
    const t = await signSession({ sub: 'u1', email: 'a@b.co', tv: 2 });
    expect(await verifySession(t)).toEqual({ sub: 'u1', email: 'a@b.co', tv: 2 });
    expect(await verifySession(t.slice(0, -2) + 'xx')).toBeNull();
    expect(await verifySession('nope')).toBeNull();
    expect(await verifySession(undefined)).toBeNull();
  });
  it('reads the cookie from a request', () => {
    const req = new Request('http://x', { headers: { cookie: 'a=1; pd_admin=abc; b=2' } });
    expect(tokenFromRequest(req)).toBe('abc');
  });
});

describe('payment signatures', () => {
  it('verifies checkout signature', () => {
    const sig = createHmac('sha256', 'rzp_test_secret').update('order_1|pay_1').digest('hex');
    expect(verifyPaymentSignature('order_1', 'pay_1', sig)).toBe(true);
    expect(verifyPaymentSignature('order_1', 'pay_2', sig)).toBe(false);
    expect(verifyPaymentSignature('order_1', 'pay_1', 'deadbeef')).toBe(false);
  });
  it('verifies webhook signature', () => {
    const body = '{"event":"payment.captured"}';
    const sig = createHmac('sha256', 'whsec_test').update(body).digest('hex');
    expect(verifyWebhookSignature(body, sig)).toBe(true);
    expect(verifyWebhookSignature(body + ' ', sig)).toBe(false);
    expect(verifyWebhookSignature(body, '')).toBe(false);
  });
});

describe('cloudinary helpers', () => {
  it('signs upload params with the secret and locks folder/format/size', () => {
    const s = createUploadSignature('products');
    expect(s.params.folder).toBe('pastels-dazzle/products');
    expect(s.params.transformation).toContain('w_1600');
    const toSign = Object.keys(s.params).sort().map((k) => `${k}=${(s.params as Record<string, unknown>)[k]}`).join('&');
    expect(s.signature).toBe(createHash('sha1').update(toSign + 'cloud-secret').digest('hex'));
  });
  it('only accepts our own cloudinary assets or local images', () => {
    const ok = 'https://res.cloudinary.com/testcloud/image/upload/v1/pastels-dazzle/products/a.jpg';
    expect(isAllowedImage(ok, 'pastels-dazzle/products/a')).toBe(true);
    expect(isAllowedImage(ok, 'someone-else/a')).toBe(false);
    expect(isAllowedImage(ok, null)).toBe(false);
    expect(isAllowedImage('https://evil.com/x.jpg', 'pastels-dazzle/products/a')).toBe(false);
    expect(isAllowedImage('https://res.cloudinary.com/other/image/upload/x.jpg', 'pastels-dazzle/a')).toBe(false);
    expect(isAllowedImage('/images/bag.jpg')).toBe(true);
    expect(isAllowedImage('/images/../secret')).toBe(false);
  });
  it('adds f_auto,q_auto and width to delivery urls', () => {
    expect(cloudinaryDeliveryUrl('https://res.cloudinary.com/c/image/upload/v1/a.jpg', 640)).toBe(
      'https://res.cloudinary.com/c/image/upload/f_auto,q_auto,w_640,c_limit/v1/a.jpg'
    );
  });
});

describe('origin check', () => {
  const mk = (origin?: string, method = 'POST') =>
    new Request('http://localhost:3003/x', { method, headers: { host: 'localhost:3003', ...(origin ? { origin } : {}) } });
  it('allows same-origin and safe methods, blocks the rest', () => {
    expect(() => assertSameOrigin(mk('http://localhost:3003'))).not.toThrow();
    expect(() => assertSameOrigin(mk(undefined, 'GET'))).not.toThrow();
    expect(() => assertSameOrigin(mk('https://evil.example'))).toThrow();
    expect(() => assertSameOrigin(mk(undefined))).toThrow();
  });
});

describe('utils', () => {
  it('slugifies', () => expect(slugify('  Aurélia & Co. Tote!! ')).toBe('aurelia-and-co-tote'));
  it('parses order numbers', () => {
    expect(parseOrderNumber('PD-1001')).toBe(1001);
    expect(parseOrderNumber('1001')).toBe(1001);
    expect(parseOrderNumber('abc')).toBeNull();
  });
  it('neutralises csv formula injection', () => {
    expect(csvEscape('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvEscape('a,b')).toBe('"a,b"');
  });
});
