-- Repeatable widening only; run against the selected application database before deploying.
-- Existing checkout keys stay unique; binary comparison preserves their exact ASCII identity.
ALTER TABLE order_items MODIFY COLUMN product_name VARCHAR(400) NOT NULL;
ALTER TABLE refund_items MODIFY COLUMN product_name VARCHAR(400) NOT NULL;
ALTER TABLE orders MODIFY COLUMN checkout_key VARCHAR(100)
    CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL;
