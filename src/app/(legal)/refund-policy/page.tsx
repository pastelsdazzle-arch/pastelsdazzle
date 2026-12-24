import type { Metadata } from 'next';
import { ContactLines, Prose } from '@/components/legal/Prose';
import { business, MAIL_URL } from '@/lib/business';
import { config } from '@/lib/config';

export const metadata: Metadata = {
  title: 'Return & Refund Policy — Pastels Dazzle',
  description: 'Returns, damaged products, cancellations and refunds at Pastels Dazzle.',
  alternates: { canonical: '/refund-policy' },
};

export default function RefundPolicyPage() {
  return (
    <Prose
      title="Return & Refund Policy"
      updated
      intro={
        <p>
          At {business.brand}, we take great care in choosing, checking and delivering every piece. Please read this policy before
          you order.
        </p>
      }
    >
      <h2>No returns or exchanges</h2>
      <p>
        Because of the nature of our products, and to maintain hygiene standards, <strong>we do not accept returns or
        exchanges</strong> once an item has been delivered. The only exception is an item that arrives damaged, defective or
        incorrect, as explained below.
      </p>

      <h2>Quality assurance</h2>
      <p>Every product is inspected before it ships and packed securely so that it reaches you in perfect condition.</p>

      <h2>Damaged, defective or incorrect products</h2>
      <p>If there is a problem with what you received:</p>
      <ul>
        <li>
          contact us <strong>within 48 hours of delivery</strong> with your order number and clear photos of the product and
          packaging;
        </li>
        <li>
          include an <strong>unboxing video</strong>. It is required for every claim, so please record yourself opening the parcel.
        </li>
      </ul>
      <p>We will then:</p>
      <ul>
        <li>review your case promptly;</li>
        <li>arrange a replacement if the item was damaged in shipping, defective or incorrect;</li>
        <li>refund you if a replacement is not available.</li>
      </ul>
      <p>
        Small variations in colour, texture and embellishment are natural in handcrafted products and are not defects. Colours can
        also look slightly different from one screen to another.
      </p>
      <ContactLines />

      <h2>Order carefully</h2>
      <ul>
        <li>Please go through the product description, images and specifications before ordering.</li>
        <li>If you are unsure about anything, ask us before you buy.</li>
        <li>
          <strong>Once placed, an order cannot be cancelled</strong> for any reason.
        </li>
      </ul>

      <h2>Refunds</h2>
      <ul>
        <li>
          If we cannot fulfil your order, for example because an item is out of stock or your pincode cannot be served, we will
          cancel it and refund the full amount you paid.
        </li>
        <li>
          Refunds go back to your original payment method through Razorpay. The amount can take 5–7 business days to appear with
          your bank.
        </li>
        <li>
          An order whose payment is not completed within {config.pendingOrderTtlMinutes} minutes closes by itself. If money was
          taken for an order that was not confirmed, contact us and we will put it right.
        </li>
      </ul>

      <h2>Bulk orders</h2>
      <p>For bulk or custom requirements, please contact us in advance so that we can meet your expectations.</p>

      <h2>Questions?</h2>
      <p>
        Write to us at <a href={MAIL_URL}>{business.email}</a> and we will be happy to help. Nothing in this policy limits the
        rights you have under Indian consumer law.
      </p>
    </Prose>
  );
}
