import { prisma } from '@/lib/db';
import { errorResponse, json } from '@/lib/http';
import { verifyWebhookSignature } from '@/lib/integrations/razorpay';
import { markOrderPaid, markPaymentFailed, markRefundedByProvider } from '@/lib/services/orders';

interface RzpEvent {
  event: string;
  payload?: {
    payment?: { entity?: { id: string; order_id?: string; error_description?: string } };
    order?: { entity?: { id: string } };
    refund?: { entity?: { id: string; payment_id: string } };
  };
}

/**
 * Razorpay webhook. Authenticated by HMAC over the raw body; idempotent per event id, so
 * Razorpay's retries are harmless. Always replies 200 for verified events we've handled/ignored.
 */
export async function POST(req: Request) {
  try {
    const raw = await req.text();
    if (raw.length > 256 * 1024) return json({ error: 'too large' }, { status: 413 });
    const sig = req.headers.get('x-razorpay-signature') ?? '';
    if (!verifyWebhookSignature(raw, sig)) return json({ error: 'invalid signature' }, { status: 400 });

    const evt = JSON.parse(raw) as RzpEvent;
    const eventId = req.headers.get('x-razorpay-event-id');
    if (eventId) {
      // Insert-if-new in one statement: a retried event id matches nothing and is skipped.
      const inserted = await prisma.$executeRaw`INSERT INTO webhook_events (id, type) VALUES (${eventId}, ${evt.event}) ON CONFLICT (id) DO NOTHING`;
      if (!inserted) return json({ ok: true, duplicate: true });
    }

    const pay = evt.payload?.payment?.entity;
    try {
    switch (evt.event) {
      case 'payment.captured':
      case 'order.paid': {
        const rzpOrderId = pay?.order_id ?? evt.payload?.order?.entity?.id;
        if (rzpOrderId) await markOrderPaid({ razorpayOrderId: rzpOrderId }, pay?.id ?? '', 'system', 'Payment confirmed by Razorpay webhook').catch((e) => {
          if (e?.status !== 404) throw e;
        });
        break;
      }
      case 'payment.failed':
        if (pay?.order_id) await markPaymentFailed(pay.order_id, pay.error_description ?? 'Payment failed');
        break;
      case 'refund.processed': {
        const r = evt.payload?.refund?.entity;
        if (r) await markRefundedByProvider(r.payment_id, r.id);
        break;
      }
    }
    } catch (e) {
      // Not handled: forget the event id so Razorpay's retry is processed.
      if (eventId) await prisma.webhookEvent.deleteMany({ where: { id: eventId } }).catch(() => {});
      throw e;
    }
    return json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
