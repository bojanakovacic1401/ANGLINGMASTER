-- Product-wide discount percentage. Run once against existing databases before deploying code that reads this column.
ALTER TABLE product
    ADD COLUMN discount_percent TINYINT UNSIGNED NOT NULL DEFAULT 0 AFTER product_price;

ALTER TABLE product
    ADD CONSTRAINT chk_product_discount_percent CHECK (discount_percent BETWEEN 0 AND 100);
