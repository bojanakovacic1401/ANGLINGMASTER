USE AnglingMaster;

-- Admin-curated products for the homepage featured section.
-- Safe to run more than once.
SET @featured_column_exists := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'product'
      AND COLUMN_NAME = 'is_featured'
);

SET @add_featured_sql := IF(
    @featured_column_exists = 0,
    "ALTER TABLE product ADD COLUMN is_featured BOOLEAN NOT NULL DEFAULT FALSE AFTER fiscal_tax_label",
    "SELECT 1"
);
PREPARE add_featured_stmt FROM @add_featured_sql;
EXECUTE add_featured_stmt;
DEALLOCATE PREPARE add_featured_stmt;

SET @featured_sort_column_exists := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'product'
      AND COLUMN_NAME = 'featured_sort_order'
);

SET @add_featured_sort_sql := IF(
    @featured_sort_column_exists = 0,
    "ALTER TABLE product ADD COLUMN featured_sort_order INT UNSIGNED NOT NULL DEFAULT 0 AFTER is_featured",
    "SELECT 1"
);
PREPARE add_featured_sort_stmt FROM @add_featured_sort_sql;
EXECUTE add_featured_sort_stmt;
DEALLOCATE PREPARE add_featured_sort_stmt;

SET @featured_index_exists := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'product'
      AND INDEX_NAME = 'idx_product_featured'
);

SET @add_featured_index_sql := IF(
    @featured_index_exists = 0,
    "CREATE INDEX idx_product_featured ON product(is_featured, featured_sort_order, product_id)",
    "SELECT 1"
);
PREPARE add_featured_index_stmt FROM @add_featured_index_sql;
EXECUTE add_featured_index_stmt;
DEALLOCATE PREPARE add_featured_index_stmt;
