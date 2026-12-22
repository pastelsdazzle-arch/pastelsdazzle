import { z } from 'zod';
import { ORDER_STATUSES, PAYMENT_STATUSES } from '@/lib/constants';
import { config } from '@/lib/config';
import { email, optionalEmail, pageQuery, phone, pincode, trimmed, uuid } from './common';
import { couponCode } from './marketing';

export const addressInput = z.object({
  name: trimmed(100, 2),
  phone,
  line1: trimmed(200, 3),
  line2: trimmed(200).default(''),
  city: trimmed(80, 2),
  state: trimmed(80, 2),
  pincode,
  country: z.literal('IN').default('IN'),
});

export const checkoutInput = z.object({
  items: z
    .array(
      z.object({
        variantId: uuid,
        quantity: z.number().int().min(1).max(config.maxQtyPerLine),
      })
    )
    .min(1)
    .max(config.maxCartLines),
  /** Guest checkout: mobile and address are required, email is optional. */
  customer: z.object({ name: trimmed(100, 2), email: optionalEmail, phone }),
  shippingAddress: addressInput,
  /** The shopper's own earlier unpaid order, when they changed something after closing the payment window. */
  replaces: uuid.optional(),
  note: trimmed(500).default(''),
  couponCode: couponCode.optional(),
});
export type CheckoutInput = z.infer<typeof checkoutInput>;

export const verifyPaymentInput = z.object({
  razorpayOrderId: trimmed(60, 5),
  razorpayPaymentId: trimmed(60, 5),
  razorpaySignature: trimmed(200, 10),
});

export const trackOrderQuery = z.object({
  number: z.string().trim().min(1).max(20),
  /** The email or mobile number used on the order. */
  contact: z.union([email, phone], { error: 'Enter the email or mobile number used on the order' }),
});

export const orderListQuery = z.object({
  ...pageQuery,
  q: z.string().trim().max(100).optional(),
  /** `to_ship` = paid orders still to be packed or sent (confirmed + processing). */
  status: z.enum([...ORDER_STATUSES, 'to_ship']).optional(),
  paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export const orderActionInput = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('status'),
    status: z.enum(['processing', 'shipped', 'delivered']),
    carrier: trimmed(60).optional(),
    trackingNumber: trimmed(80).optional(),
    trackingUrl: z.string().trim().url().max(300).optional().or(z.literal('')),
    note: trimmed(500).default(''),
  }),
  z.object({ action: z.literal('cancel'), note: trimmed(500).default('') }),
  z.object({ action: z.literal('mark-paid'), note: trimmed(500).default('') }),
  z.object({ action: z.literal('refund'), note: trimmed(500).default('') }),
  z.object({ action: z.literal('note'), adminNote: trimmed(2000) }),
]);
export type OrderAction = z.infer<typeof orderActionInput>;

export const customerListQuery = z.object({
  ...pageQuery,
  q: z.string().trim().max(100).optional(),
  blocked: z.enum(['true', 'false']).optional(),
  sort: z.enum(['newest', 'spent', 'orders']).default('newest'),
});

export const customerUpdateInput = z
  .object({ notes: trimmed(2000), isBlocked: z.boolean(), name: trimmed(100, 2), phone })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

export const loginInput = z.object({
  email,
  password: z.string().min(1).max(200),
});

export const changePasswordInput = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(10, 'Use at least 10 characters').max(200),
});

export const paymentStatusInput = z.object({ razorpayOrderId: z.string().regex(/^order_[A-Za-z0-9]{6,40}$/) });
