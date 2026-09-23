-- MySQL 8; run against the existing application database before starting the new API.
-- Discover the schema-generated CHECK name instead of assuming its numeric suffix.
SET @contact_template_check = (
    SELECT tc.CONSTRAINT_NAME
    FROM information_schema.TABLE_CONSTRAINTS tc
    JOIN information_schema.CHECK_CONSTRAINTS cc
      ON cc.CONSTRAINT_SCHEMA = tc.CONSTRAINT_SCHEMA
     AND cc.CONSTRAINT_NAME = tc.CONSTRAINT_NAME
    WHERE tc.TABLE_SCHEMA = DATABASE() AND tc.TABLE_NAME = 'email_outbox'
      AND tc.CONSTRAINT_TYPE = 'CHECK' AND cc.CHECK_CLAUSE LIKE '%template%'
    LIMIT 1
);
SET @contact_template_rule = 'ADD CONSTRAINT chk_email_outbox_template CHECK (template IN (''contact_message'',''email_verification'',''password_reset'',''order_created'',''payment_paid'',''payment_failed'',''order_status'',''fiscal_receipt''))';
SET @contact_migration_sql = CONCAT(
    'ALTER TABLE email_outbox ',
    IF(@contact_template_check IS NULL, '', CONCAT('DROP CHECK `', REPLACE(@contact_template_check, '`', '``'), '`, ')),
    @contact_template_rule
);
PREPARE contact_migration FROM @contact_migration_sql;
EXECUTE contact_migration;
DEALLOCATE PREPARE contact_migration;
