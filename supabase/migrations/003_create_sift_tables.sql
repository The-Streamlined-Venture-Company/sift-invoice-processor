-- Create clients table with exact specifications
CREATE TABLE IF NOT EXISTS clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  company_name TEXT,
  google_sheet_id TEXT,
  agentmail_inbox TEXT UNIQUE,
  settings JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create processed_emails table with exact specifications
CREATE TABLE IF NOT EXISTS processed_emails (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES clients(id) ON DELETE CASCADE,
  email_subject TEXT,
  email_from TEXT,
  email_to TEXT,
  email_body TEXT,
  attachments JSONB,
  extracted_data JSONB,
  processing_status TEXT DEFAULT 'pending',
  confidence_score INTEGER,
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  processed_at TIMESTAMPTZ
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_clients_email ON clients(email);
CREATE INDEX IF NOT EXISTS idx_clients_agentmail ON clients(agentmail_inbox);
CREATE INDEX IF NOT EXISTS idx_emails_client ON processed_emails(client_id);
CREATE INDEX IF NOT EXISTS idx_emails_status ON processed_emails(processing_status);
CREATE INDEX IF NOT EXISTS idx_emails_created ON processed_emails(created_at DESC);

-- Insert default client for testing
INSERT INTO clients (email, company_name, agentmail_inbox)
VALUES ('test@example.com', 'Test Company', 'sift')
ON CONFLICT (email) DO UPDATE
SET agentmail_inbox = 'sift',
    updated_at = NOW();