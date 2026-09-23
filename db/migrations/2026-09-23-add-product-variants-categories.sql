USE AnglingMaster;

-- Versioned replacement for the old root-level
-- FIX-AnglingMaster-variants-categories.sql one-off patch.
-- This migration is intentionally idempotent so it is safe both for:
--   1) databases that never received the old patch, and
--   2) databases where that old patch was already applied.

CREATE TABLE IF NOT EXISTS product_categories (
    category_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(80) NOT NULL UNIQUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (CHAR_LENGTH(TRIM(name)) > 0)
);

CREATE TABLE IF NOT EXISTS product_category_map (
    product_id INT UNSIGNED NOT NULL,
    category_id INT UNSIGNED NOT NULL,
    is_primary BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (product_id, category_id),
    CONSTRAINT fk_product_category_map_product
        FOREIGN KEY (product_id) REFERENCES product(product_id) ON DELETE CASCADE,
    CONSTRAINT fk_product_category_map_category
        FOREIGN KEY (category_id) REFERENCES product_categories(category_id) ON DELETE RESTRICT
);

SET @index_exists = (
    SELECT COUNT(*)
    FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'product_category_map'
      AND INDEX_NAME = 'idx_product_category_map_category'
);
SET @sql = IF(
    @index_exists = 0,
    'CREATE INDEX idx_product_category_map_category ON product_category_map(category_id, product_id)',
    'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Backfill the normalized category tables from the legacy primary-category column.
INSERT IGNORE INTO product_categories(name)
SELECT DISTINCT TRIM(product_category)
FROM product
WHERE product_category IS NOT NULL
  AND TRIM(product_category) <> '';

INSERT INTO product_category_map(product_id, category_id, is_primary)
SELECT p.product_id, c.category_id, TRUE
FROM product p
INNER JOIN product_categories c ON c.name = TRIM(p.product_category)
WHERE TRIM(p.product_category) <> ''
ON DUPLICATE KEY UPDATE
    is_primary = IF(VALUES(is_primary), TRUE, product_category_map.is_primary);

CREATE TABLE IF NOT EXISTS product_variants (
    variant_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    product_id INT UNSIGNED NOT NULL,
    sku VARCHAR(80) NOT NULL UNIQUE,
    aroma VARCHAR(80) NULL,
    size_label VARCHAR(80) NULL,
    package_label VARCHAR(80) NULL,
    price DECIMAL(12,2) NOT NULL,
    stock INT UNSIGNED NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order INT UNSIGNED NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_product_variants_product
        FOREIGN KEY (product_id) REFERENCES product(product_id) ON DELETE CASCADE,
    CHECK (price >= 0),
    CHECK (aroma IS NOT NULL OR size_label IS NOT NULL OR package_label IS NOT NULL)
);

SET @index_exists = (
    SELECT COUNT(*)
    FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'product_variants'
      AND INDEX_NAME = 'idx_product_variants_product'
);
SET @sql = IF(
    @index_exists = 0,
    'CREATE INDEX idx_product_variants_product ON product_variants(product_id, is_active, sort_order, variant_id)',
    'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Preserve the selected variant on immutable order-line snapshots.
SET @column_exists = (
    SELECT COUNT(*)
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'order_items'
      AND COLUMN_NAME = 'variant_id'
);
SET @sql = IF(
    @column_exists = 0,
    'ALTER TABLE order_items ADD COLUMN variant_id BIGINT UNSIGNED NULL AFTER product_id',
    'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @fk_exists = (
    SELECT COUNT(*)
    FROM information_schema.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'order_items'
      AND COLUMN_NAME = 'variant_id'
      AND REFERENCED_TABLE_NAME = 'product_variants'
      AND REFERENCED_COLUMN_NAME = 'variant_id'
);
SET @sql = IF(
    @fk_exists = 0,
    'ALTER TABLE order_items ADD CONSTRAINT fk_order_items_variant FOREIGN KEY (variant_id) REFERENCES product_variants(variant_id) ON DELETE RESTRICT',
    'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- The old reservation uniqueness rule allowed only one reservation per
-- order/product. Variants require the variant id to be part of the key space.
SET @old_index_exists = (
    SELECT COUNT(*)
    FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'inventory_reservations'
      AND INDEX_NAME = 'uq_reservation_order_product'
);
SET @sql = IF(
    @old_index_exists > 0,
    'ALTER TABLE inventory_reservations DROP INDEX uq_reservation_order_product',
    'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @column_exists = (
    SELECT COUNT(*)
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'inventory_reservations'
      AND COLUMN_NAME = 'variant_id'
);
SET @sql = IF(
    @column_exists = 0,
    'ALTER TABLE inventory_reservations ADD COLUMN variant_id BIGINT UNSIGNED NULL AFTER product_id',
    'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @fk_exists = (
    SELECT COUNT(*)
    FROM information_schema.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'inventory_reservations'
      AND COLUMN_NAME = 'variant_id'
      AND REFERENCED_TABLE_NAME = 'product_variants'
      AND REFERENCED_COLUMN_NAME = 'variant_id'
);
SET @sql = IF(
    @fk_exists = 0,
    'ALTER TABLE inventory_reservations ADD CONSTRAINT fk_reservation_variant FOREIGN KEY (variant_id) REFERENCES product_variants(variant_id) ON DELETE RESTRICT',
    'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @index_exists = (
    SELECT COUNT(*)
    FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'inventory_reservations'
      AND INDEX_NAME = 'idx_reservations_order_product_variant'
);
SET @sql = IF(
    @index_exists = 0,
    'CREATE INDEX idx_reservations_order_product_variant ON inventory_reservations(order_id, product_id, variant_id)',
    'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
