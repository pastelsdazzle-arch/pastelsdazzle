import type { Metadata } from 'next';
import { Fill, Prose } from '@/components/legal/Prose';
import { business } from '@/lib/business';
import { config } from '@/lib/config';

export const metadata: Metadata = {
  title: 'Cancellation, Return & Refund Policy — Pastels Dazzle',
  description: 'How to cancel an order, return a product and receive a refund at Pastels Dazzle.',
  alternates: { canonical: '/refund-policy' },
};

export default function RefundPolicyPage() {
  return (
    <Prose
      title="Cancellation, Return & Refund Policy"
      intro={
        <p>
          We want you to love your {business.brand} piece. If something isn&apos;t right, here is how cancellations, returns and
          refunds work.
        </p>
      }
    >
      <h2>Cancelling an order</h2>
      <ul>
        <li>
          You can cancel an order <strong>before it is dispatched</strong> by emailing <Fill>{business.email}</Fill> or messaging
          us on WhatsApp at <Fill>{business.whatsapp}</Fill> with your order number.
        </li>
        <li>Once an order has been dispatched it can no longer be cancelled, but it may be eligible for a return (see below).</li>
        <li>
          Online payments that are not completed within {config.pendingOrderTtlMinutes} minutes are cancelled automatically and
          no money is taken.
        </li>
        <li>
          We may cancel an order if an item is out of stock, the pincode is not serviceable, or we suspect fraud. If you have
          already paid, you will receive a full refund.
        </li>
      </ul>

      <h2>Returns</h2>
      <p>
        Because our bags are handcrafted, we accept returns only in the following cases, reported within{' '}
        <strong>[48 hours] of delivery</strong>:
      </p>
      <ul>
        <li>the product arrived damaged or defective;</li>
        <li>you received the wrong product, colour or quantity.</li>
      </ul>
      <p>To request a return, email us your order number with clear photos and, if possible, an unboxing video.</p>
      <h3>Items that cannot be returned</h3>
      <ul>
        <li>products that have been used, altered or damaged after delivery;</li>
        <li>products without their original tags, dust bag and packaging;</li>
        <li>customised, personalised or made-to-order pieces (unless they arrived damaged or defective);</li>
        <li>items bought on clearance or marked &quot;non-returnable&quot;.</li>
      </ul>
      <p>
        Natural variations in colour, texture, beadwork and embroidery are a feature of handmade products and are not treated as
        defects. Colours may look slightly different on different screens.
      </p>

      <h2>Exchanges</h2>
      <p>
        For an approved return, we can send a replacement of the same product (subject to stock) or issue a refund — whichever you
        prefer. [Exchanges for a different design are offered at our discretion.]
      </p>

      <h2>Refunds</h2>
      <ul>
        <li>Approved refunds are processed within <strong>[5–7] business days</strong> of the return reaching us and passing a quality check.</li>
        <li>
          <strong>Online payments</strong> are refunded to the original payment method through Razorpay. Your bank may take a further
          5–7 business days to show the credit.
        </li>
        <li>
          <strong>Cash on Delivery orders</strong> are refunded by bank transfer or UPI to an account you share with us.
        </li>
        <li>Shipping charges are refunded only if the return is due to our error (damaged, defective or wrong item).</li>
      </ul>

      <h2>Return shipping</h2>
      <p>
        Where possible we arrange a reverse pickup at no cost to you. If reverse pickup is not available for your pincode, we will
        ask you to ship the product to us and reimburse reasonable shipping costs for approved returns.
      </p>
      <p>
        Return address: <Fill>{business.address}</Fill>
      </p>

      <h2>Contact</h2>
      <p>
        Email <Fill>{business.email}</Fill> or call / WhatsApp <Fill>{business.phone}</Fill>, {business.hours}.
      </p>
    </Prose>
  );
}
