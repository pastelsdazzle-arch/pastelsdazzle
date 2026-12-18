import { brevoConfigured, config } from '@/lib/config';

export interface EmailMessage {
  to: { email: string; name?: string };
  subject: string;
  html: string;
  tags?: string[];
}

/**
 * Transactional email through Brevo's REST API (no SDK = tiny bundle).
 * When BREVO_API_KEY / EMAIL_FROM_ADDRESS aren't set it logs and returns false, so the rest of the
 * order flow keeps working until you add the keys.
 */
export async function sendEmail(msg: EmailMessage): Promise<boolean> {
  if (!brevoConfigured()) {
    console.info(`[email:skipped] Brevo not configured — "${msg.subject}"`);
    return false;
  }
  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': config.brevo.apiKey, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { email: config.brevo.fromAddress, name: config.brevo.fromName },
        to: [msg.to],
        subject: msg.subject,
        htmlContent: msg.html,
        tags: msg.tags,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      console.error('[email] Brevo rejected message', res.status);
      return false;
    }
    return true;
  } catch (e) {
    console.error('[email] send failed', (e as Error).message);
    return false;
  }
}
