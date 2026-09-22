USE AnglingMaster;

SET @column_exists = (
    SELECT COUNT(*)
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'refunds'
      AND COLUMN_NAME = 'buyer_id'
);
SET @sql = IF(
    @column_exists = 0,
    'ALTER TABLE refunds ADD COLUMN buyer_id VARCHAR(20) NULL AFTER reason',
    'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Older COD orders could already be marked paid before cash payments were
-- persisted in the payments ledger. Backfill one idempotent cash payment row
-- so those orders can use the same refund workflow as new COD orders.
INSERT INTO payments
(
    order_id,
    provider,
    provider_order_reference,
    idempotency_key,
    amount,
    currency,
    status,
    paid_at
)
SELECT
    o.order_id,
    'cash',
    o.order_number,
    CONCAT('cash-order-', o.order_id),
    o.total_amount,
    o.currency,
    CASE
        WHEN o.payment_status = 'partially_refunded' THEN 'partially_refunded'
        WHEN o.payment_status = 'refunded' THEN 'refunded'
        ELSE 'paid'
    END,
    COALESCE(o.delivered_at, o.updated_at, o.created_at, CURRENT_TIMESTAMP)
FROM orders o
LEFT JOIN payments p
    ON p.order_id = o.order_id
WHERE o.payment_method = 'cash'
  AND o.payment_status IN ('paid', 'partially_refunded', 'refunded')
  AND p.payment_id IS NULL;
