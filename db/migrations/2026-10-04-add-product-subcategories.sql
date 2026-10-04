CREATE TABLE IF NOT EXISTS product_subcategories (
    subcategory_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    category_id INT UNSIGNED NOT NULL,
    name VARCHAR(80) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_product_subcategory_name (category_id, name),
    CONSTRAINT fk_product_subcategory_category FOREIGN KEY (category_id) REFERENCES product_categories(category_id) ON DELETE RESTRICT,
    CHECK (CHAR_LENGTH(TRIM(name)) > 0)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS product_subcategory_map (
    product_id INT UNSIGNED NOT NULL,
    subcategory_id INT UNSIGNED NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (product_id, subcategory_id),
    KEY idx_product_subcategory_map_child (subcategory_id, product_id),
    CONSTRAINT fk_product_subcategory_map_product FOREIGN KEY (product_id) REFERENCES product(product_id) ON DELETE CASCADE,
    CONSTRAINT fk_product_subcategory_map_child FOREIGN KEY (subcategory_id) REFERENCES product_subcategories(subcategory_id) ON DELETE CASCADE
) ENGINE=InnoDB;
