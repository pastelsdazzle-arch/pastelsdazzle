import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

/*
 * Conventions
 *  - Money is stored as integer minor units (paise).
 *  - Status-like columns are TEXT + CHECK constraints (easy to evolve, no enum types).
 *  - Emails are stored lower-cased.
 */

export const PRODUCT_STATUSES = ['draft', 'active', 'archived'] as const;
export const ORDER_STATUSES = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
] as const;
export const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded'] as const;
export const PAYMENT_METHODS = ['razorpay', 'cod'] as const;
export const COUPON_TYPES = ['percent', 'fixed'] as const;

export type ProductStatus = (typeof PRODUCT_STATUSES)[number];
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });
const inList = (col: string, list: readonly string[]) =>
  sql.raw(`"${col}" in (${list.map((s) => `'${s}'`).join(', ')})`);

export interface ShippingAddress {
  name: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
}

export const adminUsers = pgTable(
  'admin_users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email').notNull(),
    name: text('name').notNull(),
    passwordHash: text('password_hash').notNull(),
    role: text('role').notNull().default('owner'),
    isActive: boolean('is_active').notNull().default(true),
    /** Bump to invalidate every existing session for this admin. */
    tokenVersion: integer('token_version').notNull().default(0),
    lastLoginAt: ts('last_login_at'),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('admin_users_email_uq').on(t.email),
    check('admin_users_role_chk', inList('role', ['owner', 'staff'])),
  ]
);

export const adminAuditLogs = pgTable(
  'admin_audit_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    adminId: uuid('admin_id').references(() => adminUsers.id, { onDelete: 'set null' }),
    adminEmail: text('admin_email'),
    action: text('action').notNull(),
    entity: text('entity').notNull(),
    entityId: text('entity_id'),
    meta: jsonb('meta'),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [index('admin_audit_created_idx').on(t.createdAt)]
);

export const categories = pgTable(
  'categories',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    imageUrl: text('image_url'),
    imagePublicId: text('image_public_id'),
    sortOrder: integer('sort_order').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: ts('created_at').notNull().defaultNow(),
    updatedAt: ts('updated_at').notNull().defaultNow(),
  },
  (t) => [uniqueIndex('categories_slug_uq').on(t.slug)]
);

export const products = pgTable(
  'products',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    subtitle: text('subtitle').notNull().default(''),
    description: text('description').notNull().default(''),
    price: integer('price').notNull(),
    compareAtPrice: integer('compare_at_price').notNull().default(0),
    badge: text('badge'),
    categoryId: uuid('category_id').references(() => categories.id, { onDelete: 'restrict' }),
    material: text('material').notNull().default(''),
    dimensions: text('dimensions').notNull().default(''),
    weight: text('weight').notNull().default(''),
    careInstructions: text('care_instructions').array().notNull().default(sql`'{}'::text[]`),
    highlights: text('highlights').array().notNull().default(sql`'{}'::text[]`),
    rating: real('rating').notNull().default(0),
    reviewCount: integer('review_count').notNull().default(0),
    featured: boolean('featured').notNull().default(false),
    status: text('status').notNull().default('draft'),
    createdAt: ts('created_at').notNull().defaultNow(),
    updatedAt: ts('updated_at').notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('products_slug_uq').on(t.slug),
    index('products_category_idx').on(t.categoryId),
    index('products_status_idx').on(t.status, t.featured),
    check('products_status_chk', inList('status', PRODUCT_STATUSES)),
    check('products_price_chk', sql`${t.price} >= 0 and ${t.compareAtPrice} >= 0`),
    check('products_rating_chk', sql`${t.rating} >= 0 and ${t.rating} <= 5`),
  ]
);

export const productImages = pgTable(
  'product_images',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    url: text('url').notNull(),
    /** Cloudinary public id; null for static/local images. */
    publicId: text('public_id'),
    alt: text('alt').notNull().default(''),
    isPrimary: boolean('is_primary').notNull().default(false),
    sortOrder: integer('sort_order').notNull().default(0),
    width: integer('width'),
    height: integer('height'),
  },
  (t) => [index('product_images_product_idx').on(t.productId, t.sortOrder)]
);

export const productVariants = pgTable(
  'product_variants',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    colorName: text('color_name').notNull(),
    colorHex: text('color_hex').notNull().default('#CCCCCC'),
    sku: text('sku').notNull(),
    stock: integer('stock').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
  },
  (t) => [
    uniqueIndex('product_variants_sku_uq').on(t.sku),
    index('product_variants_product_idx').on(t.productId),
    check('product_variants_stock_chk', sql`${t.stock} >= 0`),
  ]
);

export const customers = pgTable(
  'customers',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email').notNull(),
    name: text('name').notNull(),
    phone: text('phone'),
    notes: text('notes').notNull().default(''),
    isBlocked: boolean('is_blocked').notNull().default(false),
    createdAt: ts('created_at').notNull().defaultNow(),
    updatedAt: ts('updated_at').notNull().defaultNow(),
  },
  (t) => [uniqueIndex('customers_email_uq').on(t.email), index('customers_created_idx').on(t.createdAt)]
);

export const customerAddresses = pgTable(
  'customer_addresses',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    phone: text('phone').notNull(),
    line1: text('line1').notNull(),
    line2: text('line2').notNull().default(''),
    city: text('city').notNull(),
    state: text('state').notNull(),
    pincode: text('pincode').notNull(),
    country: text('country').notNull().default('IN'),
    isDefault: boolean('is_default').notNull().default(false),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [index('customer_addresses_customer_idx').on(t.customerId)]
);

/** Discount codes. Money fields are paise; `value` is a percentage (1-100) when type = 'percent'. */
export const coupons = pgTable(
  'coupons',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    code: text('code').notNull(),
    description: text('description').notNull().default(''),
    type: text('type').notNull(),
    value: integer('value').notNull(),
    /** Percent coupons: cap on the discount (0 = no cap). */
    maxDiscount: integer('max_discount').notNull().default(0),
    minSubtotal: integer('min_subtotal').notNull().default(0),
    freeShipping: boolean('free_shipping').notNull().default(false),
    /** Total redemptions allowed (0 = unlimited). */
    usageLimit: integer('usage_limit').notNull().default(0),
    /** Redemptions allowed per customer email (0 = unlimited). */
    perCustomerLimit: integer('per_customer_limit').notNull().default(0),
    usedCount: integer('used_count').notNull().default(0),
    startsAt: ts('starts_at'),
    expiresAt: ts('expires_at'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: ts('created_at').notNull().defaultNow(),
    updatedAt: ts('updated_at').notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('coupons_code_uq').on(t.code),
    check('coupons_type_chk', inList('type', COUPON_TYPES)),
    check('coupons_value_chk', sql`${t.value} > 0 and (${t.type} <> 'percent' or ${t.value} <= 100)`),
    check('coupons_counts_chk', sql`${t.usedCount} >= 0 and ${t.usageLimit} >= 0 and ${t.perCustomerLimit} >= 0 and ${t.minSubtotal} >= 0 and ${t.maxDiscount} >= 0`),
  ]
);

/** One row per order that used a coupon; removed again if the order is cancelled. */
export const couponRedemptions = pgTable(
  'coupon_redemptions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    couponId: uuid('coupon_id')
      .notNull()
      .references(() => coupons.id, { onDelete: 'cascade' }),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    discount: integer('discount').notNull(),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('coupon_redemptions_order_uq').on(t.orderId),
    index('coupon_redemptions_coupon_email_idx').on(t.couponId, t.email),
  ]
);

export const testimonials = pgTable(
  'testimonials',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    location: text('location').notNull().default(''),
    /** Free text, e.g. the bag they bought. */
    productName: text('product_name').notNull().default(''),
    quote: text('quote').notNull(),
    rating: integer('rating').notNull().default(5),
    imageUrl: text('image_url'),
    imagePublicId: text('image_public_id'),
    isVerified: boolean('is_verified').notNull().default(true),
    isActive: boolean('is_active').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: ts('created_at').notNull().defaultNow(),
    updatedAt: ts('updated_at').notNull().defaultNow(),
  },
  (t) => [
    index('testimonials_active_idx').on(t.isActive, t.sortOrder),
    check('testimonials_rating_chk', sql`${t.rating} between 1 and 5`),
  ]
);

export const reels = pgTable(
  'reels',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    title: text('title').notNull(),
    handle: text('handle').notNull().default(''),
    /** Display labels, e.g. "0:18" and "24.8K". */
    durationLabel: text('duration_label').notNull().default(''),
    viewsLabel: text('views_label').notNull().default(''),
    posterUrl: text('poster_url').notNull(),
    posterPublicId: text('poster_public_id'),
    /** Cloudinary-hosted video (uploaded via the admin) ... */
    videoUrl: text('video_url'),
    videoPublicId: text('video_public_id'),
    /** ... or an external link (e.g. the Instagram reel) opened on tap when there is no video. */
    linkUrl: text('link_url'),
    productId: uuid('product_id').references(() => products.id, { onDelete: 'set null' }),
    isActive: boolean('is_active').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: ts('created_at').notNull().defaultNow(),
    updatedAt: ts('updated_at').notNull().defaultNow(),
  },
  (t) => [index('reels_active_idx').on(t.isActive, t.sortOrder)]
);

export const orders = pgTable(
  'orders',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** Human-friendly number, displayed as PD-<number>. */
    number: integer('number').notNull().generatedAlwaysAsIdentity({ startWith: 1001 }),
    customerId: uuid('customer_id').references(() => customers.id, { onDelete: 'set null' }),
    email: text('email').notNull(),
    phone: text('phone').notNull(),
    status: text('status').notNull().default('pending'),
    paymentStatus: text('payment_status').notNull().default('pending'),
    paymentMethod: text('payment_method').notNull(),
    currency: text('currency').notNull().default('INR'),
    subtotal: integer('subtotal').notNull(),
    shippingFee: integer('shipping_fee').notNull().default(0),
    discount: integer('discount').notNull().default(0),
    couponId: uuid('coupon_id').references(() => coupons.id, { onDelete: 'set null' }),
    /** Snapshot of the code used (kept even if the coupon is later deleted). */
    couponCode: text('coupon_code'),
    total: integer('total').notNull(),
    shippingAddress: jsonb('shipping_address').$type<ShippingAddress>().notNull(),
    razorpayOrderId: text('razorpay_order_id'),
    razorpayPaymentId: text('razorpay_payment_id'),
    razorpayRefundId: text('razorpay_refund_id'),
    carrier: text('carrier'),
    trackingNumber: text('tracking_number'),
    trackingUrl: text('tracking_url'),
    customerNote: text('customer_note').notNull().default(''),
    adminNote: text('admin_note').notNull().default(''),
    idempotencyKey: text('idempotency_key'),
    /** True once the reserved stock has been given back (cancel/expiry). Prevents double restock. */
    stockReleased: boolean('stock_released').notNull().default(false),
    expiresAt: ts('expires_at'),
    createdAt: ts('created_at').notNull().defaultNow(),
    updatedAt: ts('updated_at').notNull().defaultNow(),
    paidAt: ts('paid_at'),
    shippedAt: ts('shipped_at'),
    deliveredAt: ts('delivered_at'),
    cancelledAt: ts('cancelled_at'),
  },
  (t) => [
    uniqueIndex('orders_number_uq').on(t.number),
    uniqueIndex('orders_razorpay_order_uq').on(t.razorpayOrderId),
    uniqueIndex('orders_idempotency_uq').on(t.idempotencyKey),
    index('orders_customer_idx').on(t.customerId),
    index('orders_status_created_idx').on(t.status, t.createdAt),
    index('orders_created_idx').on(t.createdAt),
    index('orders_email_idx').on(t.email),
    index('orders_pending_expiry_idx').on(t.expiresAt),
    check('orders_status_chk', inList('status', ORDER_STATUSES)),
    check('orders_payment_status_chk', inList('payment_status', PAYMENT_STATUSES)),
    check('orders_payment_method_chk', inList('payment_method', PAYMENT_METHODS)),
    check('orders_amounts_chk', sql`${t.subtotal} >= 0 and ${t.total} >= 0 and ${t.shippingFee} >= 0`),
  ]
);

export const orderItems = pgTable(
  'order_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    productId: uuid('product_id').references(() => products.id, { onDelete: 'set null' }),
    variantId: uuid('variant_id').references(() => productVariants.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    colorName: text('color_name').notNull().default(''),
    sku: text('sku').notNull().default(''),
    imageUrl: text('image_url'),
    unitPrice: integer('unit_price').notNull(),
    quantity: integer('quantity').notNull(),
    lineTotal: integer('line_total').notNull(),
  },
  (t) => [
    index('order_items_order_idx').on(t.orderId),
    index('order_items_product_idx').on(t.productId),
    check('order_items_qty_chk', sql`${t.quantity} > 0`),
  ]
);

export const orderEvents = pgTable(
  'order_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    fromStatus: text('from_status'),
    toStatus: text('to_status'),
    note: text('note').notNull().default(''),
    actor: text('actor').notNull().default('system'),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [index('order_events_order_idx').on(t.orderId, t.createdAt)]
);

/** Processed Razorpay webhook event ids (idempotency). */
export const webhookEvents = pgTable('webhook_events', {
  id: text('id').primaryKey(),
  type: text('type').notNull(),
  receivedAt: ts('received_at').notNull().defaultNow(),
});

/** Fixed-window rate limiter state (works across serverless instances). */
export const rateLimits = pgTable(
  'rate_limits',
  {
    key: text('key').primaryKey(),
    count: integer('count').notNull().default(0),
    resetAt: ts('reset_at').notNull(),
  },
  (t) => [index('rate_limits_reset_idx').on(t.resetAt)]
);
