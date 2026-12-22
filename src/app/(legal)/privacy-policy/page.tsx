import type { Metadata } from 'next';
import { Fill, Prose } from '@/components/legal/Prose';
import { business } from '@/lib/business';

export const metadata: Metadata = {
  title: 'Privacy Policy — Pastels Dazzle',
  description: 'What personal information Pastels Dazzle collects, why, and how it is protected.',
  alternates: { canonical: '/privacy-policy' },
};

export default function PrivacyPolicyPage() {
  return (
    <Prose
      title="Privacy Policy"
      intro={
        <p>
          This policy explains how <Fill>{business.legalName}</Fill> (&quot;{business.brand}&quot;, &quot;we&quot;, &quot;us&quot;)
          collects, uses and protects your personal information when you visit our website or place an order. We follow the
          Information Technology Act, 2000 and the Digital Personal Data Protection Act, 2023.
        </p>
      }
    >
      <h2>Information we collect</h2>
      <ul>
        <li>
          <strong>Order details:</strong> your name, mobile number and delivery address, your email address if you choose to give it, and the
          products you order.
        </li>
        <li>
          <strong>Payment information:</strong> online payments are handled by Razorpay. We never see or store your card, UPI or
          net-banking details — we only receive a payment reference and status.
        </li>
        <li>
          <strong>Messages:</strong> anything you send us by email, phone or WhatsApp.
        </li>
        <li>
          <strong>Technical data:</strong> basic information such as your IP address and browser type, used to keep the site secure
          and prevent abuse.
        </li>
      </ul>
      <p>
        We do not require you to create an account. Your shopping bag and wishlist are saved only in your own browser.
      </p>

      <h2>How we use it</h2>
      <ul>
        <li>to process, ship and support your orders, including order confirmation and shipping emails;</li>
        <li>to handle cancellations, returns and refunds;</li>
        <li>to prevent fraud and keep the website secure;</li>
        <li>to meet legal, tax and accounting requirements.</li>
      </ul>
      <p>We do not sell or rent your personal information, and we do not send marketing messages without your consent.</p>

      <h2>Who we share it with</h2>
      <p>Only with trusted service providers who need it to run the shop, and only for that purpose:</p>
      <ul>
        <li>Razorpay — payment processing;</li>
        <li>our courier partners — delivering your order;</li>
        <li>Brevo — sending order emails;</li>
        <li>Vercel and Neon — secure website hosting and database storage;</li>
        <li>government or law-enforcement authorities, when required by law.</li>
      </ul>

      <h2>Cookies</h2>
      <p>
        Our store does not use advertising or tracking cookies. Your bag and wishlist are kept in your browser&apos;s local
        storage, which you can clear at any time from your browser settings.
      </p>

      <h2>How long we keep it</h2>
      <p>
        We keep order records for as long as required by tax and accounting laws (generally up to 8 years), and other information
        only as long as needed for the purposes above.
      </p>

      <h2>Security</h2>
      <p>
        All traffic is encrypted (HTTPS). Access to customer data is limited to authorised staff with protected accounts. No
        system is perfectly secure, but we take reasonable measures to protect your information.
      </p>

      <h2>Your rights</h2>
      <p>
        You can ask us to access, correct or delete your personal information, or withdraw any consent you have given, by writing to{' '}
        <Fill>{business.email}</Fill>. We will respond within 30 days. Some information may need to be kept to meet legal obligations.
      </p>

      <h2>Grievance officer</h2>
      <p>
        <Fill>{business.grievanceOfficer}</Fill>
        <br />
        <Fill>{business.legalName}</Fill>, <Fill>{business.address}</Fill>
        <br />
        Email: <Fill>{business.email}</Fill> · Phone: <Fill>{business.phone}</Fill>
      </p>

      <h2>Changes to this policy</h2>
      <p>We may update this policy from time to time. The latest version will always be on this page, with the date it was updated.</p>
    </Prose>
  );
}
