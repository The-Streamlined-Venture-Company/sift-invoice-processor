#!/bin/bash

# Load environment variables
source .env

SUPABASE_URL="https://aezscqqitpruxopmzepb.supabase.co"
SUPABASE_SERVICE_KEY="$SUPABASE_SERVICE_KEY"

echo "Executing SQL to create tables..."
echo "Project: aezscqqitpruxopmzepb"

# Read the SQL file
SQL_CONTENT=$(cat /tmp/create_tables.sql)

# Execute the SQL using curl to Supabase REST API
# We'll execute each statement individually
echo "Starting table creation..."

# Create clients table
echo "Creating clients table..."
curl -X POST "$SUPABASE_URL/rest/v1/rpc/query" \
  -H "apikey: $SUPABASE_SERVICE_KEY" \
  -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "CREATE TABLE IF NOT EXISTS clients (id UUID PRIMARY KEY DEFAULT auth.uid(), email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, agentmail_inbox TEXT UNIQUE, google_sheet_id TEXT, ai_settings JSONB DEFAULT '"'"'{\\"model\\": \\"claude-3-sonnet\\", \\"temperature\\": 0.3, \\"extractionMode\\": \\"automatic\\"}'"'"', sheet_settings JSONB DEFAULT '"'"'{\\"autoCreateSheets\\": true, \\"dateFormat\\": \\"MM/DD/YYYY\\", \\"currency\\": \\"USD\\"}'"'"', created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(), updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW());"
  }'

echo ""
echo "Creating processed_emails table..."
curl -X POST "$SUPABASE_URL/rest/v1/rpc/query" \
  -H "apikey: $SUPABASE_SERVICE_KEY" \
  -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "CREATE TABLE IF NOT EXISTS processed_emails (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), client_id UUID REFERENCES clients(id) ON DELETE CASCADE, email_subject TEXT, email_from TEXT, processing_status TEXT CHECK (processing_status IN ('"'"'pending'"'"', '"'"'processing'"'"', '"'"'completed'"'"', '"'"'failed'"'"', '"'"'reprocessing'"'"')), extracted_data JSONB, confidence_score INTEGER, created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(), updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW());"
  }'

echo ""
echo "Creating ai_configs table..."
curl -X POST "$SUPABASE_URL/rest/v1/rpc/query" \
  -H "apikey: $SUPABASE_SERVICE_KEY" \
  -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "CREATE TABLE IF NOT EXISTS ai_configs (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), client_id UUID REFERENCES clients(id) ON DELETE CASCADE, model TEXT DEFAULT '"'"'claude-3-sonnet'"'"', temperature DECIMAL(2,1) DEFAULT 0.3, extraction_mode TEXT DEFAULT '"'"'automatic'"'"', confidence_threshold INTEGER DEFAULT 85, custom_prompts JSONB, created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(), updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW());"
  }'

echo ""
echo "Creating indexes..."
curl -X POST "$SUPABASE_URL/rest/v1/rpc/query" \
  -H "apikey: $SUPABASE_SERVICE_KEY" \
  -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "CREATE INDEX IF NOT EXISTS idx_processed_emails_client_id ON processed_emails(client_id);"
  }'

curl -X POST "$SUPABASE_URL/rest/v1/rpc/query" \
  -H "apikey: $SUPABASE_SERVICE_KEY" \
  -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "CREATE INDEX IF NOT EXISTS idx_processed_emails_status ON processed_emails(processing_status);"
  }'

curl -X POST "$SUPABASE_URL/rest/v1/rpc/query" \
  -H "apikey: $SUPABASE_SERVICE_KEY" \
  -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "CREATE INDEX IF NOT EXISTS idx_clients_agentmail_inbox ON clients(agentmail_inbox);"
  }'

echo ""
echo "Enabling RLS..."
curl -X POST "$SUPABASE_URL/rest/v1/rpc/query" \
  -H "apikey: $SUPABASE_SERVICE_KEY" \
  -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "ALTER TABLE clients ENABLE ROW LEVEL SECURITY; ALTER TABLE processed_emails ENABLE ROW LEVEL SECURITY; ALTER TABLE ai_configs ENABLE ROW LEVEL SECURITY;"
  }'

echo ""
echo "Table creation script completed!"
echo "You can verify the tables in your Supabase dashboard at:"
echo "https://supabase.com/dashboard/project/aezscqqitpruxopmzepb/editor"