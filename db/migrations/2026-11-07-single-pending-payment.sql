-- Run after reviewing: SELECT order_id, COUNT(*) FROM payments
-- WHERE status = 'pending' GROUP BY order_id HAVING COUNT(*) > 1;
-- Does not enable card payments; repeatable on an already migrated database.
SET @qa_ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'payments' AND column_name = 'pending_order_id') = 0, 'ALTER TABLE payments ADD COLUMN pending_order_id BIGINT UNSIGNED GENERATED ALWAYS AS (CASE WHEN status = ''pending'' THEN order_id ELSE NULL END) STORED', 'SELECT 1');
PREPARE qa_stmt FROM @qa_ddl; EXECUTE qa_stmt; DEALLOCATE PREPARE qa_stmt;
SET @qa_ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'payments' AND column_name = 'initialization_token') = 0, 'ALTER TABLE payments ADD COLUMN initialization_token CHAR(36) NULL', 'SELECT 1');
PREPARE qa_stmt FROM @qa_ddl; EXECUTE qa_stmt; DEALLOCATE PREPARE qa_stmt;
SET @qa_ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'payments' AND column_name = 'initialization_expires_at') = 0, 'ALTER TABLE payments ADD COLUMN initialization_expires_at DATETIME NULL', 'SELECT 1');
PREPARE qa_stmt FROM @qa_ddl; EXECUTE qa_stmt; DEALLOCATE PREPARE qa_stmt;
-- This statement deliberately fails rather than guessing how to merge existing
-- financial attempts. Resolve any pre-existing duplicate pending rows first.
SET @qa_ddl = IF((SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'payments' AND index_name = 'uq_payments_pending_order') = 0,
    'ALTER TABLE payments ADD UNIQUE KEY uq_payments_pending_order (pending_order_id)', 'SELECT 1');
PREPARE qa_stmt FROM @qa_ddl; EXECUTE qa_stmt; DEALLOCATE PREPARE qa_stmt;
