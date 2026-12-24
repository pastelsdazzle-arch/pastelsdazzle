import nodemailer, { type Transporter } from 'nodemailer';
import { business } from '@/lib/business';
import { config, mailConfigured } from '@/lib/config';

export interface EmailMessage {
  to: { email: string; name?: string };
  subject: string;
  html: string;
  /** Where replies go; the shop's own inbox unless set. */
  replyTo?: string;
}

let transporter: Transporter | null = null;

function getTransporter(): Transporter {
  if (!transporter) {
    const { host, port, user, password } = config.mail;
    transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      // Other ports start in plain text: never send the login or an order without encryption.
      requireTLS: port !== 465,
      auth: { user, pass: password },
      // Fail fast: emails run after the response, inside the serverless function's time limit.
      connectionTimeout: 8_000,
      greetingTimeout: 8_000,
      socketTimeout: 10_000,
    });
  }
  return transporter;
}

/**
 * Transactional email over SMTP (Brevo's relay by default).
 * Never throws: a mail failure must not break an order. Returns whether the message was accepted.
 */
export async function sendEmail(msg: EmailMessage): Promise<boolean> {
  if (!mailConfigured()) {
    const text = `[email] NOT SENT: SMTP_USER, SMTP_PASSWORD or EMAIL_FROM_ADDRESS is not set — "${msg.subject}"`;
    if (process.env.NODE_ENV === 'production') console.error(text);
    else console.info(text);
    return false;
  }
  try {
    await getTransporter().sendMail({
      from: { address: config.mail.fromAddress, name: config.mail.fromName },
      to: { address: msg.to.email, name: msg.to.name ?? '' },
      replyTo: msg.replyTo ?? business.email,
      subject: msg.subject,
      html: msg.html,
    });
    return true;
  } catch (e) {
    const err = e as Error & { code?: string; responseCode?: number };
    console.error('[email] send failed', err.code ?? '', err.responseCode ?? '', err.message);
    return false;
  }
}
