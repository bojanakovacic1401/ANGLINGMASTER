USE AnglingMaster;

CREATE TABLE IF NOT EXISTS admin_email_login_codes (
    admin_email_login_code_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL,
    code_hash CHAR(64) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    used_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_admin_email_login_codes_user
        FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE CASCADE,

    CONSTRAINT uq_admin_email_login_codes_user
        UNIQUE (user_id)
);

SET @index_exists = (
    SELECT COUNT(*)
    FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'admin_email_login_codes'
      AND INDEX_NAME = 'idx_admin_email_login_codes_expiry'
);
SET @sql = IF(
    @index_exists = 0,
    'CREATE INDEX idx_admin_email_login_codes_expiry ON admin_email_login_codes(expires_at, used_at)',
    'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
