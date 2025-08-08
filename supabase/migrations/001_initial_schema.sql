-- Create clients table
CREATE TABLE IF NOT EXISTS clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  agentmail_inbox TEXT UNIQUE,
  google_sheet_id TEXT,
  ai_settings JSONB DEFAULT '{"model": "claude-3-sonnet", "temperature": 0.3, "extractionMode": "automatic"}',
  sheet_settings JSONB DEFAULT '{"autoCreateSheets": true, "dateFormat": "MM/DD/YYYY", "currency": "USD"}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create processed_emails table
CREATE TABLE IF NOT EXISTS processed_emails (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES clients(id) ON DELETE CASCADE,
  email_subject TEXT,
  email_from TEXT,
  processing_status TEXT CHECK (processing_status IN ('pending', 'processing', 'completed', 'failed', 'reprocessing')),
  extracted_data JSONB,
  confidence_score INTEGER,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create ai_configs table
CREATE TABLE IF NOT EXISTS ai_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES clients(id) ON DELETE CASCADE,
  model TEXT DEFAULT 'claude-3-sonnet',
  temperature DECIMAL(2,1) DEFAULT 0.3,
  extraction_mode TEXT DEFAULT 'automatic',
  confidence_threshold INTEGER DEFAULT 85,
  custom_prompts JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_processed_emails_client_id ON processed_emails(client_id);
CREATE INDEX IF NOT EXISTS idx_processed_emails_status ON processed_emails(processing_status);
CREATE INDEX IF NOT EXISTS idx_clients_agentmail_inbox ON clients(agentmail_inbox);

-- Enable Row Level Security (RLS)
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE processed_emails ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_configs ENABLE ROW LEVEL SECURITY;

-- Create policies for clients table
CREATE POLICY "Users can view own client data" ON clients
  FOR SELECT USING (auth.uid()::text = id::text);

CREATE POLICY "Users can update own client data" ON clients
  FOR UPDATE USING (auth.uid()::text = id::text);

-- Create policies for processed_emails table
CREATE POLICY "Users can view own emails" ON processed_emails
  FOR SELECT USING (client_id IN (
    SELECT id FROM clients WHERE auth.uid()::text = id::text
  ));

CREATE POLICY "Service role can insert emails" ON processed_emails
  FOR INSERT WITH CHECK (true);

-- Create policies for ai_configs table
CREATE POLICY "Users can view own AI configs" ON ai_configs
  FOR SELECT USING (client_id IN (
    SELECT id FROM clients WHERE auth.uid()::text = id::text
  ));

CREATE POLICY "Users can update own AI configs" ON ai_configs
  FOR UPDATE USING (client_id IN (
    SELECT id FROM clients WHERE auth.uid()::text = id::text
  ));