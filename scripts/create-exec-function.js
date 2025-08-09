import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

console.log('🚀 Creating SQL execution function in Supabase');

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

async function createAndExecuteSQL() {
  try {
    // Since we can't execute raw SQL through the REST API directly,
    // let's try to create the tables one by one using the Data API
    
    console.log('🔧 Attempting to create tables using Data API...');
    
    // First, let's check if we can create a simple function
    const createFunctionSQL = `
      CREATE OR REPLACE FUNCTION execute_sql(sql_query text)
      RETURNS text
      LANGUAGE plpgsql
      AS $$
      BEGIN
        EXECUTE sql_query;
        RETURN 'Success';
      EXCEPTION
        WHEN OTHERS THEN
          RETURN SQLERRM;
      END;
      $$;
    `;
    
    // Try to use a different approach - check what functions exist
    console.log('🔍 Checking available RPC functions...');
    
    // Let's try creating tables manually in SQL editor style
    const sqlStatements = [
      `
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
      `,
      `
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
      `
    ];
    
    // Since direct SQL execution is not available through the REST API,
    // let's create a script that can be copy-pasted into the SQL editor
    console.log('\n📋 Since direct SQL execution through REST API is not available,');
    console.log('please execute the following SQL in your Supabase SQL Editor:');
    console.log('👉 https://supabase.com/dashboard/project/aezscqqitpruxopmzepb/sql');
    console.log('\n' + '='.repeat(80));
    
    const fullSQL = `
-- Sift Application Database Schema
-- Execute this in Supabase SQL Editor

-- Drop existing tables if they exist (for clean recreation)
DROP TABLE IF EXISTS processed_emails CASCADE;
DROP TABLE IF EXISTS clients CASCADE;

-- Create clients table with exact specifications
CREATE TABLE clients (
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
CREATE TABLE processed_emails (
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
CREATE INDEX idx_clients_email ON clients(email);
CREATE INDEX idx_clients_agentmail ON clients(agentmail_inbox);
CREATE INDEX idx_emails_client ON processed_emails(client_id);
CREATE INDEX idx_emails_status ON processed_emails(processing_status);
CREATE INDEX idx_emails_created ON processed_emails(created_at DESC);

-- Insert default test client
INSERT INTO clients (email, company_name, agentmail_inbox)
VALUES ('test@example.com', 'Test Company', 'sift')
ON CONFLICT (email) DO UPDATE
SET agentmail_inbox = 'sift',
    updated_at = NOW();

-- Verify the tables were created successfully
SELECT 'Tables created successfully!' as status;
SELECT * FROM clients;
SELECT COUNT(*) as processed_emails_count FROM processed_emails;
`;
    
    console.log(fullSQL);
    console.log('='.repeat(80));
    
    // Let's also try to test if the tables exist via the REST API
    await testExistingTables();
    
  } catch (error) {
    console.error('❌ Error:', error);
  }
}

async function testExistingTables() {
  console.log('\n🔍 Testing if tables already exist...');
  
  const tests = ['clients', 'processed_emails'];
  
  for (const tableName of tests) {
    try {
      const { data, error } = await supabase
        .from(tableName)
        .select('*')
        .limit(1);
      
      if (error) {
        if (error.message.includes('does not exist') || error.message.includes('schema cache')) {
          console.log(`⚪ ${tableName} table does not exist yet`);
        } else {
          console.log(`❌ ${tableName} table error: ${error.message}`);
        }
      } else {
        console.log(`✅ ${tableName} table exists and is accessible`);
        
        if (tableName === 'clients' && data && data.length > 0) {
          console.log(`   📧 Found ${data.length} client(s)`);
          console.log(`   📧 Test client: ${data[0].email}`);
          console.log(`   📬 AgentMail inbox: ${data[0].agentmail_inbox}`);
        }
      }
    } catch (error) {
      console.log(`❌ ${tableName} table test failed: ${error.message}`);
    }
  }
}

createAndExecuteSQL();