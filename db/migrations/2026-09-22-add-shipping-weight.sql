USE AnglingMaster;

SET @column_exists = (
    SELECT COUNT(*)
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'product'
      AND COLUMN_NAME = 'shipping_weight_grams'
);
SET @sql = IF(
    @column_exists = 0,
    'ALTER TABLE product ADD COLUMN shipping_weight_grams INT UNSIGNED NOT NULL DEFAULT 500 AFTER stock',
    'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Existing products receive 500 g as a placeholder only when the column is first added.
-- Replace placeholders with real product weights before production shipping is enabled.
