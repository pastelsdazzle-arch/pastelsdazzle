import type { Metadata } from 'next';
import { ContactLines, Prose, RegisteredDetails } from '@/components/legal/Prose';
import { business, isPlaceholder, MAIL_URL } from '@/lib/business';

export const metadata: Metadata = {
  title: 'Privacy Policy — Pastels Dazzle',
  description: 'What personal information Pastels Dazzle collects, why, and how it is protected.',
  alternates: { canonical: '/privacy-policy' },
};

export default function PrivacyPolicyPage() {
  return (
    <Prose
      title="Privacy Policy"
      updated
      intro={
        <p>
          This policy describes how {business.brand} (&quot;we&quot;, &quot;us&quot;) collects, uses and shares your personal
          information when you visit this website or buy from it.
        </p>
      }
    >
      <h2>Contact</h2>
      <p>
        If you have questions after reading this policy, want to know more about our privacy practices, or would like to make a
        complaint, email us at <a href={MAIL_URL}>{business.email}</a>.
      </p>

      <h2>Collecting personal information</h2>
      <p>We collect only what we need to run the shop:</p>
      <ul>
        <li>
          <strong>Order details:</strong> your name, mobile number, delivery address, the products you order and, if you choose to
          give it, your email address.
        </li>
        <li>
          <strong>Payment information:</strong> payments are handled by Razorpay. We never see or store your card, UPI or
          net-banking details; we receive only a payment reference and status.
        </li>
        <li>
          <strong>Email sign-up:</strong> the email address you enter in the website footer.
        </li>
        <li>
          <strong>Messages:</strong> anything you send us by email, phone, WhatsApp or social media.
        </li>
        <li>
          <strong>Technical data:</strong> basic information such as your IP address and browser type, used to keep the site secure
          and prevent abuse.
        </li>
      </ul>

      <h2>Using personal information</h2>
      <ul>
        <li>to process, ship and support your orders, including order emails;</li>
        <li>to handle damage claims and refunds;</li>
        <li>to tell you about new collections and offers, only if you signed up for them;</li>
        <li>to prevent fraud and keep the website secure;</li>
        <li>to meet legal, tax and accounting requirements.</li>
      </ul>
      <p>You can stop receiving news from us at any time by emailing us.</p>

      <h2>Sharing personal information</h2>
      <p>
        We do not sell or rent your personal information. We share it only with the service providers who help us run the shop, and
        only for that purpose:
      </p>
      <ul>
        <li>Razorpay, for payments;</li>
        <li>our courier partners, to deliver your order;</li>
        <li>Brevo and Google (Gmail), for email;</li>
        <li>Vercel and Neon, for website hosting and data storage;</li>
        <li>government or law-enforcement authorities, when the law requires it.</li>
      </ul>

      <h2>Cookies</h2>
      <p>
        This store does not use advertising or tracking cookies. Your bag and wishlist are kept in your own browser, and you can
        clear them at any time from your browser settings.
      </p>

      <h2>Keeping your information</h2>
      <p>
        We keep order records for as long as tax and accounting laws require (generally up to 8 years), and other information only
        for as long as it is needed for the purposes above. Traffic to this site is encrypted, and only authorised staff can see
        customer data. No system is perfectly secure, but we take reasonable measures to protect your information.
      </p>

      <h2>Your rights</h2>
      <p>
        You can ask us to show you, correct or delete your personal information, or withdraw a consent you gave, by emailing{' '}
        <a href={MAIL_URL}>{business.email}</a>. We will respond within 30 days. Some records may have to be kept to meet legal
        obligations.
      </p>

      <h2>Complaints</h2>
      <p>
        {isPlaceholder(business.grievanceOfficer)
          ? 'If you have a complaint about how your information is handled, contact us:'
          : `Our grievance officer is ${business.grievanceOfficer}. You can reach them here:`}
      </p>
      <ContactLines />
      <RegisteredDetails heading="Registered details" />

      <h2>Changes</h2>
      <p>We may update this policy from time to time. The latest version is always on this page.</p>
    </Prose>
  );
}
