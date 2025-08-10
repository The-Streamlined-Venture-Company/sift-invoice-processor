-- Create invoices table for invoice-centric view
CREATE TABLE IF NOT EXISTS invoices (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  email_id UUID REFERENCES processed_emails(id) ON DELETE CASCADE,
  client_id UUID REFERENCES clients(id) ON DELETE CASCADE,
  
  -- Core invoice data
  vendor VARCHAR(255),
  invoice_number VARCHAR(100),
  invoice_date DATE,
  due_date DATE,
  
  -- Financial data
  subtotal DECIMAL(10, 2),
  tax DECIMAL(10, 2),
  total DECIMAL(10, 2),
  currency VARCHAR(10) DEFAULT 'USD',
  
  -- Additional data
  category VARCHAR(100),
  payment_terms VARCHAR(100),
  line_items JSONB,
  
  -- Metadata
  confidence_score INTEGER,
  processing_status VARCHAR(50) DEFAULT 'completed',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX idx_invoices_client_id ON invoices(client_id);
CREATE INDEX idx_invoices_vendor ON invoices(vendor);
CREATE INDEX idx_invoices_invoice_date ON invoices(invoice_date);
CREATE INDEX idx_invoices_total ON invoices(total);

-- Create view for invoice summary
CREATE OR REPLACE VIEW invoice_summary AS
SELECT 
  i.*,
  pe.email_subject,
  pe.email_from,
  pe.created_at as email_received_at,
  c.company_name as client_name
FROM invoices i
LEFT JOIN processed_emails pe ON i.email_id = pe.id
LEFT JOIN clients c ON i.client_id = c.id
ORDER BY i.created_at DESC;

-- Migrate existing data from processed_emails to invoices
INSERT INTO invoices (
  email_id,
  client_id,
  vendor,
  invoice_number,
  invoice_date,
  due_date,
  subtotal,
  tax,
  total,
  currency,
  category,
  payment_terms,
  line_items,
  confidence_score,
  processing_status,
  created_at
)
SELECT 
  pe.id as email_id,
  pe.client_id,
  (pe.extracted_data->>'vendor')::VARCHAR(255),
  (pe.extracted_data->>'invoice_number')::VARCHAR(100),
  (pe.extracted_data->>'date')::DATE,
  (pe.extracted_data->>'due_date')::DATE,
  (pe.extracted_data->>'subtotal')::DECIMAL(10, 2),
  (pe.extracted_data->>'tax')::DECIMAL(10, 2),
  (pe.extracted_data->>'total')::DECIMAL(10, 2),
  COALESCE((pe.extracted_data->>'currency')::VARCHAR(10), 'USD'),
  (pe.extracted_data->>'category')::VARCHAR(100),
  (pe.extracted_data->>'payment_terms')::VARCHAR(100),
  pe.extracted_data->'line_items',
  pe.confidence_score,
  pe.processing_status,
  pe.created_at
FROM processed_emails pe
WHERE pe.extracted_data IS NOT NULL
  AND pe.extracted_data != '{}'::jsonb
  AND (pe.extracted_data->>'error') IS NULL
ON CONFLICT DO NOTHING;