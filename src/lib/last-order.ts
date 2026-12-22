import type { RazorpaySuccess } from '@/lib/razorpay-client';

/** The order just paid for, kept in this browser tab only so the confirmation page opens instantly. */
export interface LastOrder {
  orderNumber: string;
  email: string;
  phone: string;
  shipTo: string[];
  items: { name: string; colorName: string; quantity: number; lineTotal: number; image: string }[];
  subtotal: number;
  discount: number;
  shippingFee: number;
  total: number;
  /** Razorpay's signed result; not needed when the server has already confirmed the payment. */
  payment?: RazorpaySuccess;
  confirmed: boolean;
}

const KEY = 'pd-last-order-v1';

/** Used when the browser blocks storage: the confirmation page opens without a reload, so memory is enough. */
let inMemory: LastOrder | null = null;

export function saveLastOrder(o: LastOrder) {
  inMemory = o;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(o));
  } catch {
    /* storage disabled */
  }
}

export function readLastOrder(): LastOrder | null {
  try {
    const o = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as LastOrder | null;
    return o && typeof o.orderNumber === 'string' && Array.isArray(o.items) && (o.payment || o.confirmed) ? o : inMemory;
  } catch {
    return inMemory;
  }
}
