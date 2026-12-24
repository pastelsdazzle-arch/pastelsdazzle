import type { Metadata } from 'next';
import { ContactLines, Prose, RegisteredDetails } from '@/components/legal/Prose';
import { business, isPlaceholder } from '@/lib/business';

export const metadata: Metadata = {
  title: 'Terms of Service — Pastels Dazzle',
  description: 'The terms that apply when you browse or buy from Pastels Dazzle.',
  alternates: { canonical: '/terms-and-conditions' },
};

export default function TermsPage() {
  return (
    <Prose
      title="Terms of Service"
      updated
      intro={
        <p>
          These terms apply when you use this website or buy from {business.brand}. By placing an order you agree to them, together
          with our <a href="/shipping-policy">Shipping</a>, <a href="/refund-policy">Refund</a> and{' '}
          <a href="/privacy-policy">Privacy</a> policies.
        </p>
      }
    >
      <h2>Products</h2>
      <p>
        Our bags are handcrafted, so small variations in colour, texture, beadwork and finish are natural. We make every effort to
        show products accurately, but colours may look slightly different on your screen.
      </p>

      <h2>Prices and payment</h2>
      <ul>
        <li>All prices are in Indian Rupees (₹) and include applicable taxes unless stated otherwise.</li>
        <li>Shipping charges, if any, are shown at checkout before you pay.</li>
        <li>Payment is made online through Razorpay (UPI, cards, net banking and wallets) when you place your order.</li>
        <li>Prices and offers can change without notice. The price that applies is the one shown when you place your order.</li>
      </ul>

      <h2>Orders</h2>
      <ul>
        <li>
          Your order is placed when your payment goes through and we show you an order number. If you gave us your email, we also
          send a confirmation there.
        </li>
        <li>Once placed, an order cannot be cancelled by the customer, so please check the details before you pay.</li>
        <li>
          We may cancel an order if a product is out of stock, was listed at an obviously wrong price, cannot be delivered to your
          address, or if we suspect fraud. We will then refund the full amount you paid.
        </li>
      </ul>

      <h2>Returns and damaged items</h2>
      <p>
        We do not accept returns or exchanges after delivery. If an item arrives damaged, defective or incorrect, contact us within
        48 hours with photos and an unboxing video, as set out in our <a href="/refund-policy">Refund Policy</a>.
      </p>

      <h2>Coupons and offers</h2>
      <p>
        Discount codes have their own conditions (such as validity dates, minimum order value and usage limits), cannot be exchanged
        for cash and cannot be combined unless stated.
      </p>

      <h2>Use of the website</h2>
      <ul>
        <li>Please use the website only for lawful purposes and give accurate information when ordering.</li>
        <li>You must not interfere with the website&apos;s security, overload it, or access areas that are not meant for you.</li>
        <li>
          Photos, designs, text and logos on this site belong to {business.brand} and may not be copied or used commercially without
          written permission.
        </li>
      </ul>

      <h2>Limitation of liability</h2>
      <p>
        To the extent the law permits, our liability for any order is limited to the amount you paid for it. We are not responsible
        for delays or failures caused by events outside our reasonable control, such as courier disruptions, natural events or
        network outages.
      </p>

      <h2>Governing law</h2>
      <p>
        These terms are governed by the laws of India
        {isPlaceholder(business.jurisdiction)
          ? '.'
          : `, and any dispute is subject to the exclusive jurisdiction of the courts at ${business.jurisdiction}.`}{' '}
        They do not limit the rights you have under Indian consumer law.
      </p>

      <h2>Contact and complaints</h2>
      <p>
        We acknowledge complaints within 48 hours and aim to resolve them within 30 days.
        {!isPlaceholder(business.grievanceOfficer) && ` Our grievance officer is ${business.grievanceOfficer}.`}
      </p>
      <ContactLines />
      <RegisteredDetails heading="Registered details" />

      <h2>Changes to these terms</h2>
      <p>We may update these terms from time to time. The version on this page when you place an order applies to that order.</p>
    </Prose>
  );
}
