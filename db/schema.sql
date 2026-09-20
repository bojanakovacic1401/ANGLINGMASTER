CREATE DATABASE IF NOT EXISTS AnglingMaster
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE AnglingMaster;

-- IMPORTANT:
-- This file is for FIRST-TIME setup only.
-- Do NOT add DROP TABLE statements here and do NOT rerun it on a live database.
-- Future database changes should be made with versioned migrations.

CREATE TABLE IF NOT EXISTS users (
    user_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(60) NOT NULL,
    lastname VARCHAR(60) NOT NULL,
    username VARCHAR(40) NOT NULL UNIQUE,
    email VARCHAR(120) NOT NULL UNIQUE,
    avatar_url VARCHAR(500) NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'user',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    email_verified_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CHECK (CHAR_LENGTH(TRIM(username)) BETWEEN 3 AND 40),
    CHECK (CHAR_LENGTH(TRIM(email)) > 0),
    CHECK (role IN ('user', 'admin'))
);

CREATE TABLE IF NOT EXISTS user_sessions (
    session_id CHAR(36) PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL,
    refresh_token_hash CHAR(64) NOT NULL UNIQUE,
    expires_at TIMESTAMP NOT NULL,
    revoked_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_used_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_user_sessions_user
        FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE CASCADE
);

CREATE INDEX idx_user_sessions_user
    ON user_sessions(user_id);

CREATE INDEX idx_user_sessions_expiry
    ON user_sessions(expires_at, revoked_at);

CREATE TABLE IF NOT EXISTS product (
    product_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    sku VARCHAR(80) NOT NULL UNIQUE,
    product_name VARCHAR(120) NOT NULL,
    product_price DECIMAL(12,2) NOT NULL,
    product_description TEXT NULL,
    product_image VARCHAR(500) NULL,
    stock INT UNSIGNED NOT NULL DEFAULT 0,
    product_category VARCHAR(80) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CHECK (product_price >= 0)
);

CREATE INDEX idx_product_category_active
    ON product(product_category, is_active);

CREATE INDEX idx_product_active_created
    ON product(is_active, created_at);

CREATE TABLE IF NOT EXISTS orders (
    order_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    order_number CHAR(36) NOT NULL UNIQUE,
    user_id INT UNSIGNED NULL,

    customer_name VARCHAR(120) NOT NULL,
    customer_email VARCHAR(120) NOT NULL,
    customer_phone VARCHAR(30) NOT NULL,

    address_line VARCHAR(255) NULL,
    city VARCHAR(100) NULL,
    postal_code VARCHAR(20) NULL,
    country_code CHAR(2) NOT NULL DEFAULT 'RS',

    subtotal DECIMAL(12,2) NOT NULL,
    shipping_cost DECIMAL(12,2) NOT NULL DEFAULT 0,
    total_amount DECIMAL(12,2) NOT NULL,
    currency CHAR(3) NOT NULL DEFAULT 'RSD',

    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    payment_status VARCHAR(30) NOT NULL DEFAULT 'unpaid',
    payment_method VARCHAR(20) NOT NULL,
    shipping_method VARCHAR(20) NOT NULL,

    terms_version VARCHAR(40) NOT NULL,
    terms_accepted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_orders_user
        FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE SET NULL,

    CHECK (subtotal >= 0),
    CHECK (shipping_cost >= 0),
    CHECK (total_amount >= 0),
    CHECK (currency = 'RSD'),
    CHECK (country_code = 'RS'),
    CHECK (
        status IN (
            'pending',
            'confirmed',
            'processing',
            'shipped',
            'delivered',
            'cancelled'
        )
    ),
    CHECK (
        payment_status IN (
            'unpaid',
            'pending',
            'paid',
            'failed',
            'refunded',
            'partially_refunded'
        )
    ),
    CHECK (payment_method IN ('cash', 'card')),
    CHECK (shipping_method IN ('store', 'delivery')),
    CHECK (
        shipping_method = 'store'
        OR (
            address_line IS NOT NULL
            AND city IS NOT NULL
            AND postal_code IS NOT NULL
        )
    )
);

CREATE INDEX idx_orders_user_created
    ON orders(user_id, created_at);

CREATE INDEX idx_orders_status_created
    ON orders(status, created_at);

CREATE TABLE IF NOT EXISTS order_items (
    order_item_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    order_id BIGINT UNSIGNED NOT NULL,
    product_id INT UNSIGNED NOT NULL,

    sku VARCHAR(80) NOT NULL,
    product_name VARCHAR(120) NOT NULL,
    quantity INT UNSIGNED NOT NULL,
    unit_price DECIMAL(12,2) NOT NULL,

    CONSTRAINT fk_order_items_order
        FOREIGN KEY (order_id)
        REFERENCES orders(order_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_order_items_product
        FOREIGN KEY (product_id)
        REFERENCES product(product_id)
        ON DELETE RESTRICT,

    CHECK (quantity > 0),
    CHECK (unit_price >= 0)
);

CREATE INDEX idx_order_items_order
    ON order_items(order_id);

CREATE TABLE IF NOT EXISTS payments (
    payment_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    order_id BIGINT UNSIGNED NOT NULL,
    provider VARCHAR(50) NOT NULL,
    provider_payment_id VARCHAR(150) NULL,
    idempotency_key VARCHAR(100) NOT NULL UNIQUE,
    amount DECIMAL(12,2) NOT NULL,
    currency CHAR(3) NOT NULL DEFAULT 'RSD',
    status VARCHAR(30) NOT NULL DEFAULT 'pending',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_payments_order
        FOREIGN KEY (order_id)
        REFERENCES orders(order_id)
        ON DELETE RESTRICT,

    CHECK (amount >= 0),
    CHECK (currency = 'RSD'),
    CHECK (country_code = 'RS'),
    CHECK (
        status IN (
            'pending',
            'paid',
            'failed',
            'refunded',
            'partially_refunded'
        )
    )
);

CREATE INDEX idx_payments_order
    ON payments(order_id);

CREATE INDEX idx_payments_provider_payment
    ON payments(provider, provider_payment_id);

CREATE TABLE IF NOT EXISTS inventory_reservations (
    reservation_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    order_id BIGINT UNSIGNED NOT NULL,
    product_id INT UNSIGNED NOT NULL,
    quantity INT UNSIGNED NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'active',
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_reservation_order
        FOREIGN KEY (order_id)
        REFERENCES orders(order_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_reservation_product
        FOREIGN KEY (product_id)
        REFERENCES product(product_id)
        ON DELETE RESTRICT,

    CONSTRAINT uq_reservation_order_product
        UNIQUE (order_id, product_id),

    CHECK (quantity > 0),
    CHECK (status IN ('active', 'consumed', 'released', 'expired'))
);

CREATE INDEX idx_reservations_expiry
    ON inventory_reservations(status, expires_at);
