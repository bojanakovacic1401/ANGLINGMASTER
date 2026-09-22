USE AnglingMaster;

SET @column_exists = (
    SELECT COUNT(*)
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'fiscal_receipts'
      AND COLUMN_NAME = 'provider_issued_at'
);
SET @sql = IF(
    @column_exists = 0,
    'ALTER TABLE fiscal_receipts ADD COLUMN provider_issued_at VARCHAR(64) NULL AFTER issued_at',
    'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
