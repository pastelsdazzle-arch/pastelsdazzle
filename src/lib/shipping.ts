/**
 * Shipping charge = total packed weight, rounded up to the next full kg × the courier's rate for the pincode.
 * Used by both the checkout page and the server, so the shopper sees the same charge they pay.
 * To change a rate, edit it here: the shipping policy and FAQs read the same list.
 */

/** A product with no packed weight filled in counts as this much, so shipping is never undercharged to zero. */
export const DEFAULT_WEIGHT_GRAMS = 1000;

export interface ShippingZone {
  /** Places covered, as shown on the shipping policy. */
  places: string;
  /** Rate for each kg, in paise. */
  perKg: number;
  /** Pincodes in this zone. The first zone that matches is used. */
  pincodes: RegExp | null;
}

export const SHIPPING_ZONES: readonly ShippingZone[] = [
  { places: 'Delhi', perKg: 8000, pincodes: /^110/ },
  // 201 = Noida and Ghaziabad, 122 = Gurugram, 121 = Faridabad
  { places: 'Noida, Ghaziabad, Gurugram and Faridabad', perKg: 9000, pincodes: /^(201|122|121)/ },
  {
    places: 'Mumbai, Bengaluru, Chennai, Hyderabad, Kolkata and Ahmedabad',
    perKg: 15000,
    pincodes: /^(400|560|600|500|700|380|382[34])/,
  },
  // Uttarakhand shares its first digits with Uttar Pradesh. Only Dehradun and Roorkee have the lower rate, so
  // the rest of it (Kashipur, Pauri, Haridwar, Nainital, Pithoragarh) is picked out before the next zone.
  { places: '', perKg: 18000, pincodes: /^(2447|246[0-6]|249|262[3-6]|263)/ },
  {
    // 12-13 Haryana, 14-16 Punjab and Chandigarh, 171 Shimla, 20-28 Uttar Pradesh, Dehradun and Roorkee, 30-34 Rajasthan
    places: 'Punjab, Haryana, Chandigarh, Rajasthan, Uttar Pradesh, Dehradun, Roorkee and Shimla',
    perKg: 15000,
    pincodes: /^(1[2-6]|171|2[0-8]|3[0-4])/,
  },
  { places: 'All other places in India', perKg: 18000, pincodes: null },
];

export const isPincode = (v: string) => /^[1-9]\d{5}$/.test(v.trim());

export function shippingZone(pincode: string): ShippingZone {
  const pin = pincode.trim();
  return SHIPPING_ZONES.find((z) => !z.pincodes || z.pincodes.test(pin))!;
}

export interface WeighedLine {
  weightGrams?: number | null;
  quantity: number;
}

/** Weight the courier bills for: at least 1 kg, always a full number of kg. */
export function billableKg(lines: WeighedLine[]): number {
  const grams = lines.reduce((sum, l) => sum + (l.weightGrams || DEFAULT_WEIGHT_GRAMS) * l.quantity, 0);
  return Math.max(1, Math.ceil(grams / 1000));
}

/** Shipping charge in paise, before free shipping is considered. */
export const shippingCharge = (pincode: string, lines: WeighedLine[]) => billableKg(lines) * shippingZone(pincode).perKg;
