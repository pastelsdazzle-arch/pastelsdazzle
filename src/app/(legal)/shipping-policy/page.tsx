import type { Metadata } from 'next';
import { ContactLines, Prose } from '@/components/legal/Prose';
import { business, CUSTOM_ORDER_DAYS, SHIPPING_TIMES, WHATSAPP_URL } from '@/lib/business';
import { formatPrice } from '@/lib/format';
import { SHIPPING_ZONES } from '@/lib/shipping';

export const metadata: Metadata = {
  title: 'Shipping Policy — Pastels Dazzle',
  description: 'Processing and delivery times, shipping charges and order tracking for Pastels Dazzle orders.',
  alternates: { canonical: '/shipping-policy' },
};

export default function ShippingPolicyPage() {
  return (
    <Prose
      title="Shipping Policy"
      updated
      intro={
        <p>
          We know how much timely delivery matters, especially when you are shopping for a special occasion. Here is how shipping
          works at {business.brand}.
        </p>
      }
    >
      <h2>Shipping within India</h2>
      <p>
        We ship to serviceable pincodes across India with trusted courier partners. The total time depends on the product you
        order and where you are.
      </p>
      <ul>
        <li>
          <strong>Processing time:</strong> {SHIPPING_TIMES.processing} business days before dispatch
        </li>
        <li>
          <strong>Delivery time:</strong> {SHIPPING_TIMES.standard} business days after dispatch for most locations
        </li>
        <li>
          <strong>Metro cities:</strong> {SHIPPING_TIMES.metro} business days after dispatch
        </li>
        <li>
          <strong>Remote areas:</strong> {SHIPPING_TIMES.remote} business days after dispatch
        </li>
      </ul>

      <h2>International orders</h2>
      <p>
        We also ship internationally. Please message us on{' '}
        <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
          WhatsApp
        </a>{' '}
        to place a single or bulk order from outside India.
      </p>

      <h2>Shipping charges</h2>
      <p>
        Shipping charges depend on the quantity you order and the region it is being delivered to. The exact charge is always shown
        at checkout before you pay.
      </p>
      <p>
        Within India, we charge by the packed weight of the whole order, rounded up to the next full kg (minimum 1 kg). Rates for
        each kg:
      </p>
      <ul>
        {SHIPPING_ZONES.filter((z) => z.places).map((z) => (
          <li key={z.places}>
            <strong>{formatPrice(z.perKg)}:</strong> {z.places}
          </li>
        ))}
      </ul>

      <h2>Order tracking</h2>
      <p>
        We send order updates by email only. If you added your email at checkout, we will email you the courier name and tracking
        number once your order ships. If you did not, contact us with your order number and we will share the details.
      </p>

      <h2>Bulk and custom orders</h2>
      <p>
        <a href="/customisation">Customised bags</a> take {CUSTOM_ORDER_DAYS} days to make before they are dispatched. Bulk orders
        can also take longer to prepare, so please contact us before ordering to confirm a timeline for your event.
      </p>

      <h2>Important notes</h2>
      <ul>
        <li>Please make sure your address, pincode and mobile number are complete and correct.</li>
        <li>
          We are not responsible for delays caused by couriers, weather, festivals or other events outside our control, but we
          will help you follow up.
        </li>
        <li>If you need your order urgently, contact us before placing it.</li>
        <li>
          Record a video while opening your parcel. It is needed if you have to report a damaged item, which must be done within
          48 hours of delivery (see our <a href="/refund-policy">Refund Policy</a>).
        </li>
        <li>If a parcel comes back to us because of a wrong address or a missed delivery, re-shipping charges may apply.</li>
      </ul>

      <h2>Questions?</h2>
      <p>We are happy to help with anything about shipping:</p>
      <ContactLines />
    </Prose>
  );
}
