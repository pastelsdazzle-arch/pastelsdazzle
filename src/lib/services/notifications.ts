import 'server-only';
import { prisma } from '@/lib/db';
import { config } from '@/lib/config';
import type { ShippingAddress } from '@/lib/constants';
import { formatPrice } from '@/lib/format';
import { sendEmail } from '@/lib/integrations/mailer';
import { formatOrderNumber } from '@/lib/utils';

export type OrderEmailKind = 'confirmed' | 'shipped' | 'delivered' | 'cancelled' | 'refunded';

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const COPY: Record<OrderEmailKind, { subject: (n: string) => string; heading: string; body: string }> = {
  confirmed: {
    subject: (n) => `Order ${n} confirmed — Pastels Dazzle`,
    heading: 'Thank you for your order',
    body: "We've received your order and will begin preparing it shortly.",
  },
  shipped: {
    subject: (n) => `Order ${n} is on its way`,
    heading: 'Your order has shipped',
    body: 'Good news — your order is on its way to you.',
  },
  delivered: {
    subject: (n) => `Order ${n} delivered`,
    heading: 'Your order has been delivered',
    body: 'We hope you love your new piece. Thank you for shopping with us.',
  },
  cancelled: {
    subject: (n) => `Order ${n} cancelled`,
    heading: 'Your order has been cancelled',
    body: 'Your order was cancelled. If you were charged, a refund will be processed to your original payment method.',
  },
  refunded: {
    subject: (n) => `Refund processed for order ${n}`,
    heading: 'Your refund has been processed',
    body: 'Your refund has been initiated. It can take 5–7 business days to appear with your bank.',
  },
};

/** Loads the order and sends the matching transactional email (no-op without a customer email or SMTP). */
export async function sendOrderEmail(orderId: string, kind: OrderEmailKind) {
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { items: { orderBy: { name: 'asc' } } } });
  if (!order?.email) return; // guest order without an email: nothing to send
  const items = order.items;
  const address = order.shippingAddress as unknown as ShippingAddress;
  const number = formatOrderNumber(order.number);
  const copy = COPY[kind];

  const rows = items
    .map(
      (i) =>
        `<tr><td style="padding:6px 0">${esc(i.name)}${i.colorName ? ` <span style="color:#9A837B">(${esc(i.colorName)})</span>` : ''} × ${i.quantity}</td><td style="padding:6px 0;text-align:right">${formatPrice(i.lineTotal)}</td></tr>`
    )
    .join('');
  const tracking =
    kind === 'shipped' && (order.trackingNumber || order.carrier)
      ? `<p style="margin:16px 0">Carrier: <b>${esc(order.carrier ?? '—')}</b><br/>Tracking: <b>${esc(order.trackingNumber ?? '—')}</b>${
          order.trackingUrl && /^https?:\/\//.test(order.trackingUrl)
            ? `<br/><a href="${esc(order.trackingUrl)}">Track your parcel</a>`
            : ''
        }</p>`
      : '';

  const html = `<!doctype html><html><body style="margin:0;background:#FBF0E9;font-family:Helvetica,Arial,sans-serif;color:#231917">
<div style="max-width:560px;margin:0 auto;padding:32px 20px">
  <p style="margin:0 0 20px;text-align:center"><img src="${esc(config.siteUrl)}/images/logo-email.png" width="180" height="118" alt="Pastels Dazzle" style="border:0;font-size:22px;color:#8C4A3B"/></p>
  <div style="background:#fff;padding:28px;border:1px solid #EFE0D6">
    <h2 style="margin:0 0 8px;font-size:20px">${copy.heading}</h2>
    <p style="margin:0 0 16px;color:#6B5650">Hi ${esc(address.name)}, ${copy.body}</p>
    <p style="margin:0 0 8px"><b>Order ${number}</b></p>
    <table style="width:100%;border-collapse:collapse;font-size:14px">${rows}
      <tr><td style="padding:6px 0;border-top:1px solid #EFE0D6">Shipping</td><td style="padding:6px 0;border-top:1px solid #EFE0D6;text-align:right">${order.shippingFee ? formatPrice(order.shippingFee) : 'Free'}</td></tr>
      <tr><td style="padding:6px 0"><b>Total</b></td><td style="padding:6px 0;text-align:right"><b>${formatPrice(order.total)}</b></td></tr>
    </table>
    ${tracking}
    <p style="margin:20px 0 0;font-size:12px;color:#9A837B">Questions? Just reply to this email. — <a href="${esc(config.siteUrl)}" style="color:#8C4A3B">${esc(config.siteUrl.replace(/^https?:\/\//, ''))}</a></p>
  </div>
</div></body></html>`;

  await sendEmail({
    to: { email: order.email, name: address.name },
    subject: copy.subject(number),
    html,
  });
}
