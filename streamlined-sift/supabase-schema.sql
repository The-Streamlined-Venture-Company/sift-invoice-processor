-- Streamlined Sift Database Schema for Supabase
-- Run these commands in your Supabase SQL editor

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Clients table (stores user/company information)
CREATE TABLE clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  agentmail_inbox VARCHAR(100),
  google_sheet_id VARCHAR(255),
  ai_settings JSONB DEFAULT '{
    "model": "claude-3-sonnet",
    "temperature": 0.3,
    "extractionMode": "automatic"
  }'::jsonb,
  sheet_settings JSONB DEFAULT '{
    "columns": [
      "Date",
      "Invoice Number", 
      "Vendor",
      "Category",
      "Subtotal",
      "Tax",
      "Total",
      "Due Date",
      "Payment Terms",
      "Status"
    ],
    "sheetName": "Invoices",
    "dateFormat": "MM/DD/YYYY",
    "currency": "USD",
    "autoCreateSheets": true,
    "groupByMonth": false,
    "includeLineItems": false
  }'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Processed emails table (stores email processing history)
CREATE TABLE processed_emails (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES clients(id) ON DELETE CASCADE,
  email_subject VARCHAR(500),
  email_from VARCHAR(255),
  email_to VARCHAR(255),
  email_body TEXT,
  attachments JSONB,
  extracted_data JSONB,
  processing_status VARCHAR(50) DEFAULT 'pending' CHECK (processing_status IN ('pending', 'processing', 'reprocessing', 'completed', 'failed')),
  confidence_score INTEGER CHECK (confidence_score >= 0 AND confidence_score <= 100),
  error_message TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  processed_at TIMESTAMP WITH TIME ZONE,
  CONSTRAINT fk_client FOREIGN KEY (client_id) REFERENCES clients(id)
);

-- AI configurations table (stores custom AI settings per client)
CREATE TABLE ai_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID UNIQUE REFERENCES clients(id) ON DELETE CASCADE,
  extraction_rules JSONB DEFAULT '{}'::jsonb,
  custom_categories TEXT[] DEFAULT ARRAY[]::TEXT[],
  confidence_threshold INTEGER DEFAULT 85 CHECK (confidence_threshold >= 0 AND confidence_threshold <= 100),
  model VARCHAR(100) DEFAULT 'claude-3-sonnet',
  temperature DECIMAL(2,1) DEFAULT 0.3 CHECK (temperature >= 0 AND temperature <= 1),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CONSTRAINT fk_client_config FOREIGN KEY (client_id) REFERENCES clients(id)
);

-- Processing queue table (for async processing)
CREATE TABLE processing_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email_id UUID REFERENCES processed_emails(id) ON DELETE CASCADE,
  status VARCHAR(50) DEFAULT 'queued' CHECK (status IN ('queued', 'processing', 'completed', 'failed')),
  attempts INTEGER DEFAULT 0,
  last_attempt_at TIMESTAMP WITH TIME ZONE,
  error_message TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CONSTRAINT fk_email FOREIGN KEY (email_id) REFERENCES processed_emails(id)
);

-- Analytics table (for tracking usage and performance)
CREATE TABLE analytics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES clients(id) ON DELETE CASCADE,
  event_type VARCHAR(100) NOT NULL,
  event_data JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CONSTRAINT fk_client_analytics FOREIGN KEY (client_id) REFERENCES clients(id)
);

-- Create indexes for better query performance
CREATE INDEX idx_processed_emails_client_id ON processed_emails(client_id);
CREATE INDEX idx_processed_emails_status ON processed_emails(processing_status);
CREATE INDEX idx_processed_emails_created_at ON processed_emails(created_at DESC);
CREATE INDEX idx_ai_configs_client_id ON ai_configs(client_id);
CREATE INDEX idx_processing_queue_status ON processing_queue(status);
CREATE INDEX idx_analytics_client_id ON analytics(client_id);
CREATE INDEX idx_analytics_created_at ON analytics(created_at DESC);

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Add updated_at triggers
CREATE TRIGGER update_clients_updated_at BEFORE UPDATE ON clients
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_ai_configs_updated_at BEFORE UPDATE ON ai_configs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Row Level Security (RLS) policies
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE processed_emails ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics ENABLE ROW LEVEL SECURITY;

-- Clients can only see their own data
CREATE POLICY "Users can view own client data" ON clients
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users can update own client data" ON clients
  FOR UPDATE USING (auth.uid() = id);

-- Processed emails - users can only see their own
CREATE POLICY "Users can view own emails" ON processed_emails
  FOR SELECT USING (auth.uid() = client_id);

CREATE POLICY "Users can update own emails" ON processed_emails
  FOR UPDATE USING (auth.uid() = client_id);

CREATE POLICY "Users can insert own emails" ON processed_emails
  FOR INSERT WITH CHECK (auth.uid() = client_id);

-- AI configs - users can only manage their own
CREATE POLICY "Users can view own AI config" ON ai_configs
  FOR SELECT USING (auth.uid() = client_id);

CREATE POLICY "Users can update own AI config" ON ai_configs
  FOR UPDATE USING (auth.uid() = client_id);

CREATE POLICY "Users can insert own AI config" ON ai_configs
  FOR INSERT WITH CHECK (auth.uid() = client_id);

-- Analytics - users can only see their own
CREATE POLICY "Users can view own analytics" ON analytics
  FOR SELECT USING (auth.uid() = client_id);

-- Create a function to auto-generate AgentMail inbox on client creation
CREATE OR REPLACE FUNCTION generate_agentmail_inbox()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.agentmail_inbox IS NULL THEN
    NEW.agentmail_inbox := 'sift-' || LOWER(REPLACE(CAST(NEW.id AS TEXT), '-', ''));
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_agentmail_inbox
  BEFORE INSERT ON clients
  FOR EACH ROW
  EXECUTE FUNCTION generate_agentmail_inbox();

-- Sample data insertion (optional - for testing)
-- INSERT INTO clients (id, name, email) 
-- VALUES ('123e4567-e89b-12d3-a456-426614174000', 'Test User', 'test@example.com');

-- Grant necessary permissions (adjust based on your Supabase setup)
GRANT USAGE ON SCHEMA public TO anon;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated;