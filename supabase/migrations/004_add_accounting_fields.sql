-- Add accounting fields to processed_emails table
-- These fields align with Xero/accounting software requirements

-- Add new columns for better accounting integration
ALTER TABLE processed_emails 
ADD COLUMN IF NOT EXISTS vendor TEXT GENERATED ALWAYS AS (extracted_data->>'vendor') STORED,
ADD COLUMN IF NOT EXISTS invoice_number TEXT GENERATED ALWAYS AS (extracted_data->>'invoice_number') STORED,
ADD COLUMN IF NOT EXISTS invoice_date DATE GENERATED ALWAYS AS ((extracted_data->>'date')::DATE) STORED,
ADD COLUMN IF NOT EXISTS due_date DATE GENERATED ALWAYS AS ((extracted_data->>'due_date')::DATE) STORED,
ADD COLUMN IF NOT EXISTS total DECIMAL(10,2) GENERATED ALWAYS AS ((extracted_data->>'total')::DECIMAL) STORED,
ADD COLUMN IF NOT EXISTS tax DECIMAL(10,2) GENERATED ALWAYS AS ((extracted_data->>'tax')::DECIMAL) STORED,
ADD COLUMN IF NOT EXISTS subtotal DECIMAL(10,2) GENERATED ALWAYS AS ((extracted_data->>'subtotal')::DECIMAL) STORED,
ADD COLUMN IF NOT EXISTS currency TEXT GENERATED ALWAYS AS (extracted_data->>'currency') STORED,
ADD COLUMN IF NOT EXISTS category TEXT GENERATED ALWAYS AS (extracted_data->>'category') STORED,
ADD COLUMN IF NOT EXISTS project TEXT GENERATED ALWAYS AS (extracted_data->>'project') STORED,
ADD COLUMN IF NOT EXISTS description TEXT GENERATED ALWAYS AS (extracted_data->>'description') STORED,
ADD COLUMN IF NOT EXISTS account_number TEXT GENERATED ALWAYS AS (extracted_data->>'account_number') STORED,
ADD COLUMN IF NOT EXISTS bank_name TEXT GENERATED ALWAYS AS (extracted_data->>'bank_name') STORED,
ADD COLUMN IF NOT EXISTS sort_code TEXT GENERATED ALWAYS AS (extracted_data->>'sort_code') STORED;

-- Create indexes for commonly searched fields
CREATE INDEX IF NOT EXISTS idx_emails_vendor ON processed_emails(vendor);
CREATE INDEX IF NOT EXISTS idx_emails_invoice_number ON processed_emails(invoice_number);
CREATE INDEX IF NOT EXISTS idx_emails_invoice_date ON processed_emails(invoice_date);
CREATE INDEX IF NOT EXISTS idx_emails_due_date ON processed_emails(due_date);
CREATE INDEX IF NOT EXISTS idx_emails_total ON processed_emails(total);
CREATE INDEX IF NOT EXISTS idx_emails_currency ON processed_emails(currency);
CREATE INDEX IF NOT EXISTS idx_emails_category ON processed_emails(category);

-- Add a comment explaining the purpose
COMMENT ON COLUMN processed_emails.vendor IS 'Payee/Vendor name extracted from invoice';
COMMENT ON COLUMN processed_emails.project IS 'Project or job code for accounting purposes';
COMMENT ON COLUMN processed_emails.description IS 'Description of services/goods';
COMMENT ON COLUMN processed_emails.account_number IS 'Vendor account number for payment';
COMMENT ON COLUMN processed_emails.bank_name IS 'Bank name for payment';
COMMENT ON COLUMN processed_emails.sort_code IS 'UK sort code or bank swift code';