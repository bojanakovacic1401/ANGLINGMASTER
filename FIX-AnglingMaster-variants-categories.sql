USE AnglingMaster;

-- Run this ONCE on an existing database before starting the updated server.

CREATE TABLE IF NOT EXISTS product_categories (
    category_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(80) NOT NULL UNIQUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (CHAR_LENGTH(TRIM(name)) > 0)
);

CREATE TABLE IF NOT EXISTS product_category_map (
    product_id INT UNSIGNED NOT NULL,
    category_id INT UNSIGNED NOT NULL,
    is_primary BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (product_id, category_id),
    CONSTRAINT fk_product_category_map_product
        FOREIGN KEY (product_id) REFERENCES product(product_id) ON DELETE CASCADE,
    CONSTRAINT fk_product_category_map_category
        FOREIGN KEY (category_id) REFERENCES product_categories(category_id) ON DELETE RESTRICT
);

CREATE INDEX idx_product_category_map_category
    ON product_category_map(category_id, product_id);

INSERT IGNORE INTO product_categories(name)
SELECT DISTINCT TRIM(product_category)
FROM product
WHERE TRIM(product_category) <> '';

INSERT IGNORE INTO product_category_map(product_id, category_id, is_primary)
SELECT p.product_id, c.category_id, TRUE
FROM product p
INNER JOIN product_categories c ON c.name = p.product_category;

CREATE TABLE IF NOT EXISTS product_variants (
    variant_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    product_id INT UNSIGNED NOT NULL,
    sku VARCHAR(80) NOT NULL UNIQUE,
    aroma VARCHAR(80) NULL,
    size_label VARCHAR(80) NULL,
    package_label VARCHAR(80) NULL,
    price DECIMAL(12,2) NOT NULL,
    stock INT UNSIGNED NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order INT UNSIGNED NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_product_variants_product
        FOREIGN KEY (product_id) REFERENCES product(product_id) ON DELETE CASCADE,
    CHECK (price >= 0),
    CHECK (aroma IS NOT NULL OR size_label IS NOT NULL OR package_label IS NOT NULL)
);

CREATE INDEX idx_product_variants_product
    ON product_variants(product_id, is_active, sort_order, variant_id);

ALTER TABLE order_items
    ADD COLUMN variant_id BIGINT UNSIGNED NULL AFTER product_id,
    ADD CONSTRAINT fk_order_items_variant
        FOREIGN KEY (variant_id) REFERENCES product_variants(variant_id) ON DELETE RESTRICT;

ALTER TABLE inventory_reservations
    DROP INDEX uq_reservation_order_product,
    ADD COLUMN variant_id BIGINT UNSIGNED NULL AFTER product_id,
    ADD CONSTRAINT fk_reservation_variant
        FOREIGN KEY (variant_id) REFERENCES product_variants(variant_id) ON DELETE RESTRICT;

CREATE INDEX idx_reservations_order_product_variant
    ON inventory_reservations(order_id, product_id, variant_id);
