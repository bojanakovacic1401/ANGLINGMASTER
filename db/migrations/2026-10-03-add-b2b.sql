-- Run on the existing Aiven MySQL database BEFORE deploying the B2B backend.
-- Additive and rerunnable. Existing users, retail prices and stock are unchanged.
CREATE TABLE IF NOT EXISTS b2b_accounts (
    user_id INT UNSIGNED PRIMARY KEY,
    company_name VARCHAR(160) NOT NULL,
    pib CHAR(9) NOT NULL,
    registration_number CHAR(8) NOT NULL,
    address VARCHAR(255) NOT NULL,
    city VARCHAR(120) NOT NULL,
    postal_code VARCHAR(20) NOT NULL,
    phone VARCHAR(30) NOT NULL,
    shipping_cost DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    approved_by INT UNSIGNED NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_b2b_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    CHECK (shipping_cost >= 0)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS b2b_product_rules (
    product_id INT UNSIGNED PRIMARY KEY,
    is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    unit_price DECIMAL(12,2) NOT NULL,
    pack_size INT UNSIGNED NOT NULL,
    pack_mode VARCHAR(10) NOT NULL,
    allowed_variant_ids JSON NOT NULL,
    variant_prices JSON NOT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_b2b_product FOREIGN KEY (product_id) REFERENCES product(product_id) ON DELETE CASCADE,
    CHECK (unit_price > 0),
    CHECK (pack_size BETWEEN 1 AND 1000),
    CHECK (pack_mode IN ('fixed','mixed','both'))
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS b2b_invitations (
    user_id INT UNSIGNED PRIMARY KEY,
    token_hash CHAR(64) NOT NULL UNIQUE,
    expires_at TIMESTAMP NOT NULL,
    used_at TIMESTAMP NULL,
    CONSTRAINT fk_b2b_invitation_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS b2b_order_details (
    order_id BIGINT UNSIGNED PRIMARY KEY,
    snapshot JSON NOT NULL,
    CONSTRAINT fk_b2b_order FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE
) ENGINE=InnoDB;
