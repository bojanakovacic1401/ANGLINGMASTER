CREATE DATABASE IF NOT EXISTS AnglingMaster
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE AnglingMaster;

-- =========================================================
-- FIRST-TIME SETUP ONLY
-- Do not rerun this file over a live database.
-- Use versioned migrations for existing databases.
-- =========================================================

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
    deactivated_at TIMESTAMP NULL,
    email_verified_at TIMESTAMP NULL,
    mfa_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    mfa_secret_encrypted TEXT NULL,
    mfa_pending_secret_encrypted TEXT NULL,
    mfa_setup_version INT UNSIGNED NOT NULL DEFAULT 0,
    auth_version INT UNSIGNED NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CHECK (CHAR_LENGTH(TRIM(username)) BETWEEN 3 AND 40),
    CHECK (CHAR_LENGTH(TRIM(email)) > 0),
    CHECK (role IN ('user','admin'))
);

CREATE TABLE IF NOT EXISTS user_sessions (
    session_id CHAR(36) PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL,
    refresh_token_hash CHAR(64) NOT NULL UNIQUE,
    auth_version INT UNSIGNED NOT NULL DEFAULT 0,
    ip_address VARCHAR(64) NULL,
    user_agent VARCHAR(500) NULL,
    expires_at TIMESTAMP NOT NULL,
    revoked_at TIMESTAMP NULL,
    revoked_reason VARCHAR(40) NULL,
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

CREATE INDEX idx_user_sessions_user_active
    ON user_sessions(user_id, revoked_at, expires_at);

CREATE TABLE IF NOT EXISTS user_session_refresh_history (
    refresh_history_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    session_id CHAR(36) NOT NULL,
    refresh_token_hash CHAR(64) NOT NULL UNIQUE,
    used_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_refresh_history_session
        FOREIGN KEY (session_id)
        REFERENCES user_sessions(session_id)
        ON DELETE CASCADE
);

CREATE INDEX idx_refresh_history_session_used
    ON user_session_refresh_history(session_id, used_at);

CREATE TABLE IF NOT EXISTS account_tokens (
    token_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL,
    token_hash CHAR(64) NOT NULL UNIQUE,
    token_type VARCHAR(30) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    used_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_account_tokens_user
        FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE CASCADE,

    CHECK (token_type IN ('email_verification','password_reset'))
);

CREATE INDEX idx_account_tokens_user_type
    ON account_tokens(user_id, token_type, used_at);

CREATE INDEX idx_account_tokens_expiry
    ON account_tokens(expires_at, used_at);

CREATE TABLE IF NOT EXISTS email_change_requests (
    email_change_request_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL,
    token_hash CHAR(64) NOT NULL UNIQUE,
    new_email VARCHAR(120) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    used_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_email_change_requests_user
        FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE CASCADE,

    CHECK (CHAR_LENGTH(TRIM(new_email)) > 0)
);

CREATE INDEX idx_email_change_requests_user_active
    ON email_change_requests(user_id, used_at, expires_at);

CREATE INDEX idx_email_change_requests_expiry
    ON email_change_requests(expires_at, used_at);

CREATE TABLE IF NOT EXISTS mfa_recovery_codes (
    recovery_code_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL,
    code_hash CHAR(64) NOT NULL,
    used_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_mfa_recovery_user
        FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE CASCADE,

    CONSTRAINT uq_mfa_recovery_code
        UNIQUE (user_id, code_hash)
);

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

CREATE INDEX idx_admin_email_login_codes_expiry
    ON admin_email_login_codes(expires_at, used_at);

CREATE TABLE IF NOT EXISTS product (
    product_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    sku VARCHAR(80) NOT NULL UNIQUE,
    product_name VARCHAR(120) NOT NULL,
    product_price DECIMAL(12,2) NOT NULL,
    discount_percent TINYINT UNSIGNED NOT NULL DEFAULT 0,
    product_description TEXT NULL,
    product_short_description VARCHAR(600) NULL,
    product_image VARCHAR(500) NULL,
    stock INT UNSIGNED NOT NULL DEFAULT 0,
    shipping_weight_grams INT UNSIGNED NOT NULL DEFAULT 500,
    product_category VARCHAR(80) NOT NULL,
    fiscal_tax_label VARCHAR(10) NULL,
    is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    featured_sort_order INT UNSIGNED NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CHECK (product_price >= 0),
    CHECK (discount_percent BETWEEN 0 AND 100),
    CHECK (shipping_weight_grams BETWEEN 1 AND 31500)
);

CREATE INDEX idx_product_category_active
    ON product(product_category, is_active);

CREATE INDEX idx_product_active_created
    ON product(is_active, created_at);

CREATE INDEX idx_product_featured
    ON product(is_featured, featured_sort_order, product_id);

-- Run against the existing application database; safe to run again.
CREATE TABLE IF NOT EXISTS user_wishlist (
    user_id INT UNSIGNED NOT NULL,
    product_id INT UNSIGNED NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, product_id),
    INDEX idx_wishlist_user_created (user_id, created_at),
    CONSTRAINT fk_wishlist_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    CONSTRAINT fk_wishlist_product FOREIGN KEY (product_id) REFERENCES product(product_id) ON DELETE CASCADE
) ENGINE=InnoDB;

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

CREATE TABLE IF NOT EXISTS product_images (
    product_image_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    product_id INT UNSIGNED NOT NULL,
    storage_key VARCHAR(700) NOT NULL,
    upload_token_hash CHAR(64) NULL UNIQUE,
    image_url VARCHAR(1000) NOT NULL,
    content_type VARCHAR(100) NOT NULL,
    size_bytes BIGINT UNSIGNED NOT NULL,
    alt_text VARCHAR(200) NOT NULL DEFAULT '',
    sort_order INT UNSIGNED NOT NULL DEFAULT 0,
    display_theme VARCHAR(10) NOT NULL DEFAULT 'shared',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_product_images_product
        FOREIGN KEY (product_id)
        REFERENCES product(product_id)
        ON DELETE CASCADE,

    CONSTRAINT uq_product_images_storage_key
        UNIQUE (storage_key)
);

CREATE INDEX idx_product_images_product_sort
    ON product_images(product_id, sort_order, product_image_id);

CREATE TABLE IF NOT EXISTS orders (
    order_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    order_number CHAR(36) NOT NULL UNIQUE,
    checkout_key VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL UNIQUE,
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

    carrier VARCHAR(80) NULL,
    tracking_number VARCHAR(120) NULL,
    tracking_url VARCHAR(1000) NULL,
    shipped_at TIMESTAMP NULL,
    delivered_at TIMESTAMP NULL,
    cancelled_at TIMESTAMP NULL,

    cod_confirmation_expires_at TIMESTAMP NULL,
    cod_confirmed_at TIMESTAMP NULL,
    cod_confirmed_by INT UNSIGNED NULL,

    terms_version VARCHAR(40) NOT NULL,
    terms_accepted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_orders_user
        FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE SET NULL,

    CONSTRAINT fk_orders_cod_confirmer
        FOREIGN KEY (cod_confirmed_by)
        REFERENCES users(user_id)
        ON DELETE SET NULL,

    CHECK (subtotal >= 0),
    CHECK (shipping_cost >= 0),
    CHECK (total_amount >= 0),
    CHECK (currency = 'RSD'),
    CHECK (country_code = 'RS'),
    CHECK (status IN ('pending','confirmed','processing','shipped','delivered','cancelled')),
    CHECK (payment_status IN ('unpaid','pending','paid','failed','refunded','partially_refunded')),
    CHECK (payment_method IN ('cash','card')),
    CHECK (shipping_method IN ('store','delivery')),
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

CREATE INDEX idx_orders_payment_created
    ON orders(payment_status, created_at);

CREATE INDEX idx_orders_customer_email
    ON orders(customer_email);

CREATE INDEX idx_orders_abuse_user_state
    ON orders(user_id, payment_method, payment_status, status, created_at);

CREATE TABLE IF NOT EXISTS shipments (
    shipment_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    order_id BIGINT UNSIGNED NOT NULL,
    provider VARCHAR(50) NOT NULL,
    provider_shipment_id VARCHAR(180) NULL,
    idempotency_key VARCHAR(100) NOT NULL UNIQUE,
    carrier VARCHAR(80) NOT NULL,
    tracking_number VARCHAR(120) NOT NULL,
    tracking_url VARCHAR(1000) NULL,
    cash_on_delivery_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
    currency CHAR(3) NOT NULL DEFAULT 'RSD',
    status VARCHAR(30) NOT NULL DEFAULT 'label_created',
    is_current BOOLEAN NOT NULL DEFAULT TRUE,
    last_event_at TIMESTAMP NULL,
    shipped_at TIMESTAMP NULL,
    delivered_at TIMESTAMP NULL,
    cancelled_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_shipments_order
        FOREIGN KEY (order_id)
        REFERENCES orders(order_id)
        ON DELETE RESTRICT,

    CONSTRAINT uq_shipments_provider_id
        UNIQUE (provider, provider_shipment_id),

    CHECK (cash_on_delivery_amount >= 0),
    CHECK (currency = 'RSD'),
    CHECK (
        status IN (
            'label_created',
            'in_transit',
            'out_for_delivery',
            'delivered',
            'exception',
            'returned',
            'cancelled'
        )
    )
);

CREATE INDEX idx_shipments_order_current
    ON shipments(order_id, is_current, shipment_id);

CREATE INDEX idx_shipments_status_event
    ON shipments(status, last_event_at, shipment_id);

CREATE INDEX idx_shipments_tracking
    ON shipments(carrier, tracking_number);

CREATE TABLE IF NOT EXISTS shipment_events (
    shipment_event_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    shipment_id BIGINT UNSIGNED NOT NULL,
    idempotency_key VARCHAR(100) NOT NULL UNIQUE,
    status VARCHAR(30) NOT NULL,
    description VARCHAR(500) NULL,
    location VARCHAR(160) NULL,
    occurred_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_shipment_events_shipment
        FOREIGN KEY (shipment_id)
        REFERENCES shipments(shipment_id)
        ON DELETE CASCADE,

    CHECK (
        status IN (
            'label_created',
            'in_transit',
            'out_for_delivery',
            'delivered',
            'exception',
            'returned',
            'cancelled'
        )
    )
);

CREATE INDEX idx_shipment_events_shipment_time
    ON shipment_events(shipment_id, occurred_at, shipment_event_id);

CREATE TABLE IF NOT EXISTS order_items (
    order_item_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    order_id BIGINT UNSIGNED NOT NULL,
    product_id INT UNSIGNED NOT NULL,
    variant_id BIGINT UNSIGNED NULL,
    sku VARCHAR(80) NOT NULL,
    product_name VARCHAR(400) NOT NULL,
    quantity INT UNSIGNED NOT NULL,
    unit_price DECIMAL(12,2) NOT NULL,
    fiscal_tax_label VARCHAR(10) NULL,

    CONSTRAINT fk_order_items_order
        FOREIGN KEY (order_id)
        REFERENCES orders(order_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_order_items_product
        FOREIGN KEY (product_id)
        REFERENCES product(product_id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_order_items_variant
        FOREIGN KEY (variant_id)
        REFERENCES product_variants(variant_id)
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
    provider_payment_id VARCHAR(180) NULL,
    provider_order_reference VARCHAR(100) NULL,
    idempotency_key VARCHAR(100) NOT NULL UNIQUE,
    amount DECIMAL(12,2) NOT NULL,
    currency CHAR(3) NOT NULL DEFAULT 'RSD',
    status VARCHAR(30) NOT NULL DEFAULT 'pending',
    pending_order_id BIGINT UNSIGNED GENERATED ALWAYS AS (CASE WHEN status = 'pending' THEN order_id ELSE NULL END) STORED,
    initialization_token CHAR(36) NULL,
    initialization_expires_at DATETIME NULL,
    UNIQUE KEY uq_payments_pending_order (pending_order_id),
    checkout_url VARCHAR(1000) NULL,
    checkout_json JSON NULL,
    failure_reason VARCHAR(500) NULL,
    paid_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_payments_order
        FOREIGN KEY (order_id)
        REFERENCES orders(order_id)
        ON DELETE RESTRICT,

    CHECK (amount >= 0),
    CHECK (currency = 'RSD'),
    CHECK (status IN ('pending','paid','failed','refunded','partially_refunded')),

    CONSTRAINT uq_payments_provider_payment
        UNIQUE (provider, provider_payment_id),

    CONSTRAINT uq_payments_provider_order_reference
        UNIQUE (provider, provider_order_reference)
);

CREATE INDEX idx_payments_order
    ON payments(order_id);

CREATE INDEX idx_payments_provider_reference
    ON payments(provider, provider_order_reference);

CREATE TABLE IF NOT EXISTS payment_webhook_events (
    webhook_event_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    provider VARCHAR(50) NOT NULL,
    provider_event_id VARCHAR(180) NOT NULL,
    payload_sha256 CHAR(64) NOT NULL,
    processed_at TIMESTAMP NULL,
    processing_error VARCHAR(500) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_payment_webhook_event
        UNIQUE (provider, provider_event_id)
);

CREATE TABLE IF NOT EXISTS refunds (
    refund_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    payment_id BIGINT UNSIGNED NOT NULL,
    provider_refund_id VARCHAR(180) NULL,
    idempotency_key VARCHAR(100) NOT NULL UNIQUE,
    provider_request_id CHAR(36) NOT NULL UNIQUE,
    operation VARCHAR(20) NOT NULL DEFAULT 'return',
    execution_mode VARCHAR(20) NOT NULL DEFAULT 'automatic',
    fiscalization_required BOOLEAN NOT NULL DEFAULT TRUE,
    items_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
    shipping_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
    amount DECIMAL(12,2) NOT NULL,
    currency CHAR(3) NOT NULL DEFAULT 'RSD',
    reason VARCHAR(500) NULL,
    buyer_id VARCHAR(20) NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'pending',
    failure_reason VARCHAR(500) NULL,
    manual_confirmed_by INT UNSIGNED NULL,
    manual_confirmed_at TIMESTAMP NULL,
    completed_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_refunds_payment
        FOREIGN KEY (payment_id)
        REFERENCES payments(payment_id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_refunds_manual_confirmer
        FOREIGN KEY (manual_confirmed_by)
        REFERENCES users(user_id)
        ON DELETE SET NULL,

    CHECK (operation IN ('return','void')),
    CHECK (execution_mode IN ('automatic','manual')),
    CHECK (items_amount >= 0),
    CHECK (shipping_amount >= 0),
    CHECK (amount > 0),
    CHECK (currency = 'RSD'),
    CHECK (status IN ('pending','succeeded','failed'))
);

CREATE INDEX idx_refunds_payment
    ON refunds(payment_id);

CREATE INDEX idx_refunds_status_created
    ON refunds(status, created_at);

CREATE TABLE IF NOT EXISTS refund_items (
    refund_item_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    refund_id BIGINT UNSIGNED NOT NULL,
    order_item_id BIGINT UNSIGNED NOT NULL,
    sku VARCHAR(80) NOT NULL,
    product_name VARCHAR(400) NOT NULL,
    quantity INT UNSIGNED NOT NULL,
    unit_price DECIMAL(12,2) NOT NULL,
    fiscal_tax_label VARCHAR(10) NULL,

    CONSTRAINT fk_refund_items_refund
        FOREIGN KEY (refund_id)
        REFERENCES refunds(refund_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_refund_items_order_item
        FOREIGN KEY (order_item_id)
        REFERENCES order_items(order_item_id)
        ON DELETE RESTRICT,

    CHECK (quantity > 0),
    CHECK (unit_price >= 0)
);

CREATE INDEX idx_refund_items_refund
    ON refund_items(refund_id);

CREATE INDEX idx_refund_items_order_item
    ON refund_items(order_item_id);

CREATE TABLE IF NOT EXISTS payment_reconciliation_jobs (
    reconciliation_job_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    payment_id BIGINT UNSIGNED NOT NULL UNIQUE,
    order_id BIGINT UNSIGNED NOT NULL,
    refund_id BIGINT UNSIGNED NULL UNIQUE,
    reason VARCHAR(80) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'pending',
    attempts INT UNSIGNED NOT NULL DEFAULT 0,
    last_error VARCHAR(500) NULL,
    last_alerted_at TIMESTAMP NULL,
    resolved_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_reconciliation_payment
        FOREIGN KEY (payment_id)
        REFERENCES payments(payment_id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_reconciliation_order
        FOREIGN KEY (order_id)
        REFERENCES orders(order_id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_reconciliation_refund
        FOREIGN KEY (refund_id)
        REFERENCES refunds(refund_id)
        ON DELETE RESTRICT,

    CHECK (
        reason IN (
            'late_payment_cancelled',
            'late_payment_stock_released',
            'duplicate_successful_payment'
        )
    ),
    CHECK (status IN ('pending','awaiting_refund','resolved','failed'))
);

CREATE INDEX idx_reconciliation_open
    ON payment_reconciliation_jobs(status, created_at, reconciliation_job_id);

CREATE INDEX idx_reconciliation_order
    ON payment_reconciliation_jobs(order_id, status);

CREATE TABLE IF NOT EXISTS inventory_reservations (
    reservation_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    order_id BIGINT UNSIGNED NOT NULL,
    product_id INT UNSIGNED NOT NULL,
    variant_id BIGINT UNSIGNED NULL,
    quantity INT UNSIGNED NOT NULL,
    reservation_type VARCHAR(20) NOT NULL DEFAULT 'card_payment',
    status VARCHAR(20) NOT NULL DEFAULT 'active',
    expires_at TIMESTAMP NOT NULL,
    payment_started_at TIMESTAMP NULL,
    consumed_at TIMESTAMP NULL,
    released_at TIMESTAMP NULL,
    release_reason VARCHAR(40) NULL,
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

    CONSTRAINT fk_reservation_variant
        FOREIGN KEY (variant_id)
        REFERENCES product_variants(variant_id)
        ON DELETE RESTRICT,

    CHECK (quantity > 0),
    CHECK (reservation_type IN ('card_payment','cod_confirmation')),
    CHECK (status IN ('active','consumed','released','expired')),
    CHECK (
        release_reason IS NULL
        OR release_reason IN (
            'payment_timeout',
            'payment_failed',
            'admin_cancelled',
            'cod_confirmation_timeout',
            'manual'
        )
    )
);

CREATE INDEX idx_reservations_expiry
    ON inventory_reservations(status, expires_at);

CREATE INDEX idx_reservations_order_status
    ON inventory_reservations(order_id, status);

CREATE INDEX idx_reservations_order_product_variant
    ON inventory_reservations(order_id, product_id, variant_id);

CREATE INDEX idx_reservations_type_expiry
    ON inventory_reservations(reservation_type, status, expires_at, order_id);

CREATE TABLE IF NOT EXISTS fiscal_receipts (
    fiscal_receipt_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    order_id BIGINT UNSIGNED NOT NULL,
    refund_id BIGINT UNSIGNED NULL,
    provider VARCHAR(50) NOT NULL,
    receipt_type VARCHAR(20) NOT NULL DEFAULT 'sale',
    idempotency_key VARCHAR(120) NULL UNIQUE,
    external_id VARCHAR(180) NULL,
    fiscal_number VARCHAR(180) NULL,
    receipt_url VARCHAR(1000) NULL,
    amount DECIMAL(12,2) NULL,
    currency CHAR(3) NOT NULL DEFAULT 'RSD',
    status VARCHAR(30) NOT NULL DEFAULT 'pending',
    failure_reason VARCHAR(500) NULL,
    issued_at TIMESTAMP NULL,
    provider_issued_at VARCHAR(64) NULL,
    attempt_count INT UNSIGNED NOT NULL DEFAULT 0,
    last_attempt_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_fiscal_receipts_order
        FOREIGN KEY (order_id)
        REFERENCES orders(order_id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_fiscal_receipts_refund
        FOREIGN KEY (refund_id)
        REFERENCES refunds(refund_id)
        ON DELETE RESTRICT,

    CHECK (receipt_type IN ('sale','refund')),
    CHECK (status IN ('pending','issued','failed')),
    CHECK (amount IS NULL OR amount >= 0),
    CHECK (currency = 'RSD')
);

CREATE INDEX idx_fiscal_receipts_order_status
    ON fiscal_receipts(order_id, status, created_at);

CREATE INDEX idx_fiscal_receipts_refund
    ON fiscal_receipts(refund_id);

CREATE TABLE IF NOT EXISTS fiscal_jobs (
    fiscal_job_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    order_id BIGINT UNSIGNED NOT NULL,
    job_type VARCHAR(20) NOT NULL,
    idempotency_key VARCHAR(120) NOT NULL UNIQUE,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    attempts INT UNSIGNED NOT NULL DEFAULT 0,
    max_attempts INT UNSIGNED NOT NULL DEFAULT 8,
    next_attempt_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    locked_at TIMESTAMP NULL,
    locked_by CHAR(36) NULL,
    last_error VARCHAR(500) NULL,
    completed_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_fiscal_jobs_order
        FOREIGN KEY (order_id)
        REFERENCES orders(order_id)
        ON DELETE RESTRICT,

    CHECK (job_type IN ('sale')),
    CHECK (status IN ('pending','processing','done','failed')),
    CHECK (max_attempts > 0)
);

CREATE INDEX idx_fiscal_jobs_worker
    ON fiscal_jobs(status, next_attempt_at, fiscal_job_id);

CREATE TABLE IF NOT EXISTS fiscal_refund_jobs (
    fiscal_refund_job_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    order_id BIGINT UNSIGNED NOT NULL,
    refund_id BIGINT UNSIGNED NOT NULL UNIQUE,
    idempotency_key VARCHAR(120) NOT NULL UNIQUE,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    attempts INT UNSIGNED NOT NULL DEFAULT 0,
    max_attempts INT UNSIGNED NOT NULL DEFAULT 8,
    next_attempt_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    locked_at TIMESTAMP NULL,
    locked_by CHAR(36) NULL,
    last_error VARCHAR(500) NULL,
    completed_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_fiscal_refund_jobs_order
        FOREIGN KEY (order_id)
        REFERENCES orders(order_id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_fiscal_refund_jobs_refund
        FOREIGN KEY (refund_id)
        REFERENCES refunds(refund_id)
        ON DELETE RESTRICT,

    CHECK (status IN ('pending','processing','done','failed')),
    CHECK (max_attempts > 0)
);

CREATE INDEX idx_fiscal_refund_jobs_worker
    ON fiscal_refund_jobs(status, next_attempt_at, fiscal_refund_job_id);

CREATE TABLE IF NOT EXISTS email_outbox (
    email_outbox_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    recipient VARCHAR(320) NOT NULL,
    template VARCHAR(40) NOT NULL,
    encrypted_payload LONGTEXT NOT NULL,
    dedupe_key VARCHAR(160) NOT NULL UNIQUE,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    attempts INT UNSIGNED NOT NULL DEFAULT 0,
    max_attempts INT UNSIGNED NOT NULL DEFAULT 8,
    provider_message_id VARCHAR(180) NULL,
    next_attempt_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    locked_at TIMESTAMP NULL,
    locked_by CHAR(36) NULL,
    last_error VARCHAR(500) NULL,
    sent_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CHECK (
        template IN (
            'contact_message',
            'email_verification',
            'password_reset',
            'order_created',
            'payment_paid',
            'payment_failed',
            'order_status',
            'fiscal_receipt'
        )
    ),
    CHECK (status IN ('pending','processing','sent','failed')),
    CHECK (max_attempts > 0)
);

CREATE INDEX idx_email_outbox_worker
    ON email_outbox(status, next_attempt_at, email_outbox_id);

CREATE INDEX idx_email_outbox_recipient_created
    ON email_outbox(recipient, created_at);

CREATE TABLE IF NOT EXISTS audit_logs (
    audit_log_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    actor_user_id INT UNSIGNED NULL,
    action VARCHAR(120) NOT NULL,
    entity_type VARCHAR(80) NOT NULL,
    entity_id VARCHAR(120) NULL,
    request_id VARCHAR(80) NULL,
    ip_address VARCHAR(64) NULL,
    metadata_json JSON NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_audit_logs_user
        FOREIGN KEY (actor_user_id)
        REFERENCES users(user_id)
        ON DELETE SET NULL
);

CREATE INDEX idx_audit_entity
    ON audit_logs(entity_type, entity_id, created_at);

-- =========================================================
-- STEP 11 ADMIN / BACK-OFFICE PERFORMANCE INDEXES
-- =========================================================

CREATE INDEX idx_users_admin_listing
    ON users(role, is_active, created_at);

CREATE INDEX idx_users_verification_created
    ON users(email_verified_at, created_at);

CREATE INDEX idx_product_admin_stock
    ON product(is_active, stock, created_at);

CREATE INDEX idx_orders_admin_state
    ON orders(status, payment_status, created_at);

CREATE INDEX idx_payments_status_created
    ON payments(status, created_at);

CREATE INDEX idx_audit_actor_created
    ON audit_logs(actor_user_id, created_at);

CREATE INDEX idx_audit_action_created
    ON audit_logs(action, created_at);

-- B2B tables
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

-- Podkategorije proizvoda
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
