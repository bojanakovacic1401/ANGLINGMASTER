-- Select the existing application database before running. Safe to rerun.

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='users' AND column_name='auth_version') = 0, 'ALTER TABLE users ADD COLUMN auth_version INT UNSIGNED NOT NULL DEFAULT 0', 'SELECT 1');
PREPARE am_security_stmt FROM @ddl;
EXECUTE am_security_stmt;
DEALLOCATE PREPARE am_security_stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='users' AND column_name='mfa_pending_secret_encrypted') = 0, 'ALTER TABLE users ADD COLUMN mfa_pending_secret_encrypted TEXT NULL', 'SELECT 1');
PREPARE am_security_stmt FROM @ddl;
EXECUTE am_security_stmt;
DEALLOCATE PREPARE am_security_stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='users' AND column_name='mfa_setup_version') = 0, 'ALTER TABLE users ADD COLUMN mfa_setup_version INT UNSIGNED NOT NULL DEFAULT 0', 'SELECT 1');
PREPARE am_security_stmt FROM @ddl;
EXECUTE am_security_stmt;
DEALLOCATE PREPARE am_security_stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='user_sessions' AND column_name='auth_version') = 0, 'ALTER TABLE user_sessions ADD COLUMN auth_version INT UNSIGNED NOT NULL DEFAULT 0', 'SELECT 1');
PREPARE am_security_stmt FROM @ddl;
EXECUTE am_security_stmt;
DEALLOCATE PREPARE am_security_stmt;

UPDATE users SET mfa_pending_secret_encrypted=mfa_secret_encrypted, mfa_secret_encrypted=NULL WHERE mfa_enabled=FALSE AND mfa_secret_encrypted IS NOT NULL AND mfa_pending_secret_encrypted IS NULL;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='product_images' AND column_name='upload_token_hash') = 0, 'ALTER TABLE product_images ADD COLUMN upload_token_hash CHAR(64) NULL, ADD UNIQUE KEY uq_product_images_upload_token (upload_token_hash)', 'SELECT 1');
PREPARE am_security_stmt FROM @ddl;
EXECUTE am_security_stmt;
DEALLOCATE PREPARE am_security_stmt;
