-- Guest checkout: email becomes optional. Customers without an email are identified by mobile number.
ALTER TABLE "customers" ALTER COLUMN "email" DROP NOT NULL;
ALTER TABLE "orders" ALTER COLUMN "email" DROP NOT NULL;
ALTER TABLE "coupon_redemptions" ALTER COLUMN "email" DROP NOT NULL;

-- Per-customer coupon limits also count by mobile number.
ALTER TABLE "coupon_redemptions" ADD COLUMN "phone" TEXT;
UPDATE "coupon_redemptions" r SET "phone" = o."phone" FROM "orders" o WHERE o."id" = r."order_id";

CREATE INDEX "customers_phone_idx" ON "customers"("phone");
CREATE INDEX "coupon_redemptions_coupon_phone_idx" ON "coupon_redemptions"("coupon_id", "phone");
