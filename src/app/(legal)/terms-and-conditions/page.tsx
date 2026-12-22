import type { Metadata } from 'next';
import { Fill, Prose } from '@/components/legal/Prose';
import { business } from '@/lib/business';

export const metadata: Metadata = {
  title: 'Terms & Conditions — Pastels Dazzle',
  description: 'The terms that apply when you browse or buy from Pastels Dazzle.',
  alternates: { canonical: '/terms-and-conditions' },
};

export default function TermsPage() {
  return (
    <Prose
      title="Terms & Conditions"
      intro={
        <p>
          These terms apply when you use this website or buy from {business.brand}, a brand of <Fill>{business.legalName}</Fill>,
          registered at <Fill>{business.address}</Fill> (GSTIN <Fill>{business.gstin}</Fill>). By placing an order you agree to
          these terms, together with our <a href="/shipping-policy">Shipping</a>, <a href="/refund-policy">Cancellation &amp;
          Refund</a> and <a href="/privacy-policy">Privacy</a> policies.
        </p>
      }
    >
      <h2>Products</h2>
      <p>
        Our bags are handcrafted, so small variations in colour, texture, beadwork and finish are natural and make every piece unique.
        We make every effort to show products accurately, but colours may look slightly different on your screen.
      </p>

      <h2>Prices and payment</h2>
      <ul>
        <li>All prices are in Indian Rupees (₹) and include applicable taxes unless stated otherwise.</li>
        <li>Shipping charges, if any, are shown at checkout before you pay.</li>
        <li>
          Payments are made online through Razorpay (cards, UPI, net banking and wallets) when you place your order.
        </li>
        <li>
          Prices and offers can change without notice. The price that applies is the one shown when you place your order.
        </li>
        <li>
          If a product is listed at an obviously wrong price because of an error, we may cancel the order and refund any amount
          paid in full.
        </li>
      </ul>

      <h2>Orders</h2>
      <p>
        Your order is placed when your payment goes through and we show you an order number. If you give us your email, we also send a confirmation
        there. We may refuse or cancel an order — for example if
        the product is out of stock, the address cannot be served, or we suspect fraudulent activity — and will refund any amount
        paid in full.
      </p>

      <h2>Coupons and offers</h2>
      <p>
        Discount codes are subject to their own conditions (validity dates, minimum order value, usage limits), cannot be exchanged
        for cash and cannot be combined unless stated.
      </p>

      <h2>Shipping, cancellations and returns</h2>
      <p>
        Delivery, cancellation, return and refund terms are explained in our <a href="/shipping-policy">Shipping &amp; Delivery
        Policy</a> and <a href="/refund-policy">Cancellation, Return &amp; Refund Policy</a>.
      </p>

      <h2>Use of the website</h2>
      <ul>
        <li>Please use the website only for lawful purposes and provide accurate information when ordering.</li>
        <li>
          You must not try to interfere with the website&apos;s security, overload it, or access areas that are not meant for you.
        </li>
        <li>
          All content on this site — photos, designs, text and logos — belongs to {business.brand} and may not be copied or used
          commercially without written permission.
        </li>
      </ul>

      <h2>Limitation of liability</h2>
      <p>
        To the extent permitted by law, our liability for any order is limited to the amount you paid for it. We are not responsible
        for delays or failures caused by events outside our reasonable control, such as courier disruptions, natural events or
        network outages.
      </p>

      <h2>Governing law</h2>
      <p>
        These terms are governed by the laws of India. Any dispute will be subject to the exclusive jurisdiction of the courts at{' '}
        <Fill>{business.jurisdiction}</Fill>.
      </p>

      <h2>Contact and grievances</h2>
      <p>
        For questions or complaints, contact <Fill>{business.grievanceOfficer}</Fill> at <Fill>{business.email}</Fill> or{' '}
        <Fill>{business.phone}</Fill>. We acknowledge complaints within 48 hours and aim to resolve them within 30 days.
      </p>

      <h2>Changes to these terms</h2>
      <p>We may update these terms from time to time. The version on this page at the time you place an order applies to that order.</p>
    </Prose>
  );
}
