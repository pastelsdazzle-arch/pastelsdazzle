-- Packed weight, used to work out the shipping charge. 0 = not filled in (counted as 1 kg).
ALTER TABLE "products" ADD COLUMN "weight_grams" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "products" ADD CONSTRAINT "products_weight_grams_chk" CHECK ("weight_grams" >= 0);

-- Start from the weight already written on each product ("780 g", "1.25 kg", or a bare number of grams).
UPDATE "products" SET "weight_grams" = ROUND(
  (regexp_match("weight", '^\s*(\d{1,6}(?:\.\d+)?)'))[1]::numeric * CASE WHEN "weight" ~* '^\s*[\d.]+\s*kg' THEN 1000 ELSE 1 END
)::int
WHERE "weight" ~* '^\s*\d{1,6}(\.\d+)?\s*(kg|kgs|g|gm|gms|grams?)?\.?\s*$';
