USE AnglingMaster;

ALTER TABLE fiscal_receipts
    ADD COLUMN provider_issued_at VARCHAR(64) NULL AFTER issued_at;
