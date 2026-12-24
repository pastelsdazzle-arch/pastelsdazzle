import { BrandIcon } from '@/components/BrandIcons';
import { WHATSAPP_URL } from '@/lib/business';

/** Floating "Contact Us" button that opens a WhatsApp chat with the shop. */
export function WhatsAppButton() {
  return (
    <a className="whatsapp-float" href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" aria-label="Contact us on WhatsApp">
      <span className="whatsapp-float-label">Contact Us</span>
      <span className="whatsapp-float-icon">
        <BrandIcon name="whatsapp" size={28} />
      </span>
    </a>
  );
}
