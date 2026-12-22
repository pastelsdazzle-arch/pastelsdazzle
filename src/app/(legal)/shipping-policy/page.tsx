import type { Metadata } from 'next';
import { Fill, Prose } from '@/components/legal/Prose';
import { ORDER_TRACKING_ENABLED } from '@/lib/public-config';
import { business } from '@/lib/business';
import { config } from '@/lib/config';
import { formatPrice } from '@/lib/format';

export const metadata: Metadata = {
  title: 'Shipping & Delivery Policy — Pastels Dazzle',
  description: 'Shipping charges, dispatch times, delivery estimates and tracking for Pastels Dazzle orders.',
  alternates: { canonical: '/shipping-policy' },
};

export default function ShippingPolicyPage() {
  return (
    <Prose
      title="Shipping & Delivery Policy"
      intro={
        <p>
          Every {business.brand} piece is checked, wrapped and dispatched with care. This policy explains where we ship, what it
          costs and how long it takes.
        </p>
      }
    >
      <h2>Where we ship</h2>
      <p>
        We currently deliver to serviceable pincodes across India. You can check your pincode on any product page before ordering.
        We do not ship internationally at the moment — for international enquiries, please <a href="/contact">contact us</a>.
      </p>

      <h2>Shipping charges</h2>
      <ul>
        <li>
          <strong>Free shipping</strong> on orders of {formatPrice(config.freeShippingThreshold)} and above.
        </li>
        <li>A flat fee of {formatPrice(config.shippingFee)} applies to orders below that amount.</li>
        <li>The exact shipping charge is always shown at checkout before you pay.</li>
      </ul>

      <h2>Dispatch time</h2>
      <p>
        In-stock orders are usually dispatched within <strong>[1–2] business days</strong> of order confirmation. Handcrafted or
        made-to-order pieces may need <strong>[5–7] business days</strong> before dispatch; this is mentioned on the product page
        where it applies. Orders placed on Sundays or public holidays are processed on the next business day.
      </p>

      <h2>Delivery time</h2>
      <p>
        After dispatch, delivery normally takes{' '}
        <strong>
          {config.deliveryDaysMin}–{config.deliveryDaysMax} business days
        </strong>{' '}
        for most locations. Remote areas, the North-East, Jammu &amp; Kashmir and island territories can take a few days longer.
        Delivery dates are estimates and can be affected by courier delays, weather, festivals or other events outside our control.
      </p>

      <h2>Order tracking</h2>
      <p>
        We send order updates by email only. If you added your email at checkout, we email you the courier name and tracking
        number once your order ships.{' '}
        {ORDER_TRACKING_ENABLED ? (
          <>
            You can also check the status any time with <strong>Track Your Order</strong> in the site footer, using your order
            number (for example PD-1001) and the email address or mobile number used at checkout.
          </>
        ) : (
          <>
            For an update at any time, <a href="/contact">contact us</a> with your order number (for example PD-1001).
          </>
        )}
      </p>

      <h2>Cash on Delivery</h2>
      <p>
        Cash on Delivery is available on orders up to {formatPrice(config.codMaxTotal)}, subject to pincode serviceability. Please
        keep the exact amount ready; our courier partners may not carry change.
      </p>

      <h2>Receiving your parcel</h2>
      <ul>
        <li>Please check that the outer packaging is sealed and undamaged before accepting the parcel.</li>
        <li>
          If the parcel looks tampered with or damaged, refuse delivery or note it with the courier, and contact us within{' '}
          <strong>48 hours</strong> with photos or an unboxing video.
        </li>
        <li>
          If a delivery attempt fails because of an incorrect address or the recipient being unavailable, the courier will
          usually retry. Re-shipping charges may apply for orders returned to us undelivered.
        </li>
      </ul>

      <h2>Questions</h2>
      <p>
        Write to us at <Fill>{business.email}</Fill> or call / WhatsApp <Fill>{business.phone}</Fill> ({business.hours}).
      </p>
    </Prose>
  );
}
