CREATE DATABASE IF NOT EXISTS AnglingMaster
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE AnglingMaster;

DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS product;
DROP TABLE IF EXISTS users;

CREATE TABLE product(
    product_id INT AUTO_INCREMENT PRIMARY KEY,
    product_name VARCHAR(40) NOT NULL,
    product_price DECIMAL(10,2) NOT NULL,
    product_description TEXT,
    product_image VARCHAR(255),
    stock INT NOT NULL DEFAULT 0,
    product_category VARCHAR(40) NOT NULL,

    CHECK (stock >= 0),
    CHECK (product_price >= 0)
);

CREATE TABLE users(
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(40) NOT NULL,
    lastname VARCHAR(40) NOT NULL,
    username VARCHAR(40) NOT NULL UNIQUE,
    email VARCHAR(120) NOT NULL UNIQUE,
    avatar_url VARCHAR(255) NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'user',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CHECK (CHAR_LENGTH(TRIM(username)) BETWEEN 3 AND 40),
    CHECK (CHAR_LENGTH(TRIM(email)) > 0),
    CHECK (role IN ('user', 'admin'))
);

CREATE TABLE orders(
    order_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,

    subtotal DECIMAL(10,2) NOT NULL,
    shipping_cost DECIMAL(10,2) NOT NULL DEFAULT 0,
    total_amount DECIMAL(10,2) NOT NULL,

    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    payment_status VARCHAR(20) NOT NULL DEFAULT 'unpaid',
    payment_method VARCHAR(20) NOT NULL,
    shipping_method VARCHAR(20) NOT NULL,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id)
        REFERENCES users(user_id),

    CHECK (subtotal >= 0),
    CHECK (shipping_cost >= 0),
    CHECK (total_amount >= 0),

    CHECK (
        status IN (
            'pending',
            'processing',
            'shipped',
            'delivered',
            'cancelled'
        )
    ),

    CHECK (
        payment_status IN (
            'unpaid',
            'paid',
            'refunded'
        )
    ),

    CHECK (
        payment_method IN (
            'cash',
            'card'
        )
    ),

    CHECK (
        shipping_method IN (
            'store',
            'delivery'
        )
    )
);

CREATE TABLE order_items (
    order_item_id INT AUTO_INCREMENT PRIMARY KEY,

    order_id INT NOT NULL,
    product_id INT NOT NULL,

    quantity INT NOT NULL,
    unit_price DECIMAL(10,2) NOT NULL,

    FOREIGN KEY (order_id)
        REFERENCES orders(order_id)
        ON DELETE CASCADE,

    FOREIGN KEY (product_id)
        REFERENCES product(product_id),

    CHECK (quantity > 0),
    CHECK (unit_price >= 0)
);