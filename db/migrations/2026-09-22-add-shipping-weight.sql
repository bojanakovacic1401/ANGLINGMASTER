USE AnglingMaster;

ALTER TABLE product
    ADD COLUMN shipping_weight_grams INT UNSIGNED NOT NULL DEFAULT 500 AFTER stock;

-- Existing products receive 500 g as a safe placeholder so checkout keeps working.
-- Update real product weights from the admin panel before going live.
