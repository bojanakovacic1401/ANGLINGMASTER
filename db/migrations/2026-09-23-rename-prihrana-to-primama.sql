-- Canonical category rename: Prihrana -> Primama.
-- Safe for existing installations and preserves all product-category mappings.
START TRANSACTION;

INSERT INTO product_categories (name)
SELECT 'Primama'
WHERE NOT EXISTS (
    SELECT 1 FROM product_categories WHERE name = 'Primama'
);

SET @primama_id := (SELECT category_id FROM product_categories WHERE name = 'Primama' LIMIT 1);
SET @prihrana_id := (SELECT category_id FROM product_categories WHERE name = 'Prihrana' LIMIT 1);

-- Merge any existing Prihrana mappings into the canonical Primama category.
INSERT INTO product_category_map (product_id, category_id, is_primary)
SELECT pcm.product_id, @primama_id, pcm.is_primary
FROM product_category_map pcm
WHERE @prihrana_id IS NOT NULL
  AND pcm.category_id = @prihrana_id
ON DUPLICATE KEY UPDATE
    is_primary = IF(VALUES(is_primary), TRUE, product_category_map.is_primary);

-- Keep the legacy primary-category column aligned with the canonical name.
UPDATE product
SET product_category = 'Primama'
WHERE LOWER(TRIM(product_category)) = 'prihrana';

-- Remove the old mapping/category only after the merge completed.
DELETE FROM product_category_map
WHERE @prihrana_id IS NOT NULL
  AND @prihrana_id <> @primama_id
  AND category_id = @prihrana_id;

DELETE FROM product_categories
WHERE @prihrana_id IS NOT NULL
  AND @prihrana_id <> @primama_id
  AND category_id = @prihrana_id;

COMMIT;
