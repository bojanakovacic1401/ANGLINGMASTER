USE AnglingMaster;

-- Separate product galleries for light and dark storefront themes.
-- Existing covers keep their old meaning (0 = LIGHT, 1 = DARK), while
-- existing gallery images stay shared so no current image disappears.
SET @theme_column_exists := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'product_images'
      AND COLUMN_NAME = 'display_theme'
);

SET @add_theme_sql := IF(
    @theme_column_exists = 0,
    "ALTER TABLE product_images ADD COLUMN display_theme VARCHAR(10) NOT NULL DEFAULT 'shared' AFTER sort_order",
    "SELECT 1"
);
PREPARE add_theme_stmt FROM @add_theme_sql;
EXECUTE add_theme_stmt;
DEALLOCATE PREPARE add_theme_stmt;

UPDATE product_images
SET display_theme = CASE
    WHEN sort_order = 0 THEN 'light'
    WHEN sort_order = 1 THEN 'dark'
    ELSE 'shared'
END
WHERE display_theme = 'shared';
