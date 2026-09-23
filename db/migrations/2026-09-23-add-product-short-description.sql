USE AnglingMaster;

SET @column_exists = (
    SELECT COUNT(*)
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'product'
      AND COLUMN_NAME = 'product_short_description'
);
SET @sql = IF(
    @column_exists = 0,
    'ALTER TABLE product ADD COLUMN product_short_description VARCHAR(600) NULL AFTER product_description',
    'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
