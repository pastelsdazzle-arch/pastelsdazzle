-- A photo can belong to one colour of a bag. Empty = shown for every colour.
ALTER TABLE "product_images" ADD COLUMN "variant_id" UUID;
ALTER TABLE "product_images" ADD CONSTRAINT "product_images_variant_id_product_variants_id_fk"
  FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
CREATE INDEX "product_images_variant_idx" ON "product_images"("variant_id");
